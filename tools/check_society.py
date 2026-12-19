"""Optional browser smoke test. Run against npm run preview with Python Playwright."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

# Accelerated and paused for inspection. No events or attendees are injected.
SETUP = """kind => {
  const g = window.__game;
  g.ui.el.modal.classList.remove('open');
  const s = new g.sim.constructor(null,4207);
  g.swap(s);
  g.setSpeed(0);
  const hours = {dance:39, vigil:39, assembly:28, relief:87, supper:15, sewing:63,
                 memorial:15, welcome:63, agreements:76}[kind];
  if (kind === 'memorial') { s.S.sick = 1; s.S.acc.death = 1; }
  if (kind === 'welcome') {
    for (const type of ['quarry','lumber']) s.setSlots(s.S.buildings.find(b=>b.type===type).id,0);
    s.advance(.1);
    if (!s.expedition('hunt')) throw Error('No crew');
  }
  if (kind === 'assembly' || kind === 'agreements' || kind === 'relief') s.setPolicy('nightshift',true);
  for (let i=0;i<hours;i++) {
    if (kind==='relief' && i===74) { s.setPolicy('nightshift',false); s.S.res.food=22; }
    if (kind==='vigil') s.S.res.water=50;
    s.advance(1);
  }
  s.events=[];
  g.ui.refresh(true);
  return kind === 'agreements' ? !!s.S.society.table : s.S.society.meeting?.kind === kind;
}"""

CHECK = """() => {
  const g=__game, v=g.view, s=g.sim, m=s.S.society.meeting;
  v.update(0,0);
  for (const mesh of v.props.meshes) {
    if (mesh.count > mesh.instanceMatrix.count) throw Error('Pool overflow');
    const values=mesh.instanceMatrix.array.slice(0,16*mesh.count);
    if (values.some(x=>!Number.isFinite(x)||Math.abs(x)>100)) throw Error('Invalid geometry');
  }
  for (const a of m.seats) {
    const r=s.society.byId.get(a.id);
    if (!v.visiblePeople.includes(r)) throw Error('Absent from render list');
  }
  // Project the rendered bodies, including the moving pairs in the Reel.
  // A tap must select the person standing there, even after partners swap sides.
  const matrix = v.camera.matrixWorld.clone(), pos = v.camera.position.clone();
  const instances = new Map();
  let target;
  for (const r of v.visiblePeople) {
    const mesh = v.buildingModels === 'new' ? v.settlers[r.modelIndex % v.settlers.length].mesh : v.pBody;
    const n = instances.get(mesh) || 0;
    instances.set(mesh, n + 1);
    if (r.sessionId !== 'public' || r.route.length) continue;
    mesh.getMatrixAt(n,matrix);
    pos.setFromMatrixPosition(matrix);
    const turn = Math.abs(pos.x - (r.x-32)*2);
    pos.y += 0.75;
    pos.project(v.camera);
    const x = (1 + pos.x) * innerWidth / 2, y = (1 - pos.y) * innerHeight / 2;
    if (v.personAt(x,y) !== r) throw Error('Wrong resident selected at ' + r.name);
    if (x < 8 || x >= innerWidth-52) throw Error('Participant behind controls at ' + x);
    if (!target || turn > target.turn) target = {x,y,turn,index:r.index};
  }
  return [m.name, m.seats.length, v.props.meshes.filter(o=>o.visible).length,
          v.renderer.info.render.calls, v.renderer.info.render.triangles, target];
}"""


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--url', default='http://localhost:4173/Almond-Valley/')
    args.add_argument('--executable')
    args.add_argument('--out', type=Path, required=True)
    opts = args.parse_args()
    opts.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=opts.executable,
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        page = browser.new_page(viewport={'width': 390, 'height': 844},
                                is_mobile=True, has_touch=True)
        page.set_default_timeout(120000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(opts.url)
        page.wait_for_function('window.__game?.view?.settlers?.length > 0')
        ev = page.evaluate

        def tap(action):
            page.locator(f'[data-a="{action}"]:visible').first.tap()

        def shot(name):
            page.screenshot(path=opts.out / (name+'.png'))

        for kind in ('vigil', 'dance', 'assembly', 'supper', 'sewing', 'memorial', 'welcome', 'relief'):
            assert ev(SETUP, kind), kind
            if kind == 'vigil':
                page.locator('#life').tap()
                shot('participants')
                tap('watch')
            else:
                ev('()=>__game.view.watchMeeting()')
            *stats, target = ev(CHECK)
            print(stats, flush=True)
            shot(kind)
            if kind == 'dance':
                assert target['turn'] > .5
                page.touchscreen.tap(target['x'], target['y'])
                assert ev('__game.ui.panel') == {'id': 'resident', 'arg': target['index']}
                tap('close')
            assert not errors, errors

        assert ev(SETUP, 'agreements')
        tap('nav:people')
        page.locator('.life-link').first.tap()
        tap('open:society:1')
        shot('agreements')
        tap('soc:promise')
        tap('soc:rest')
        for index in [2, 3]:
            tap('open:society:'+str(index))
            assert ev('shbody.scrollWidth===shbody.clientWidth')
        page.locator('.citizen').first.tap()
        shot('speaker')
        page.locator('[data-a^="follow:"]').tap()
        assert ev('''()=>{const g=__game,v=g.view,r=v.following;
          g.sim.advance(.3);v.update(.1,.3);g.ui.refresh(true);
          return !!r && v.cam.target.x===(r.x-32)*2 && v.cam.target.z===(r.z-32)*2}''')
        tap('unfollow')
        assert ev('!__game.view.following')
        assert ev("""()=>{const g=__game;g.save();g.load();g.setSpeed(0);
                     return g.sim.S.society.promise.issue==='hours'&&g.sim.S.society.rest}""")
        page.set_viewport_size({'width': 320, 'height': 640})
        for index in range(4):
            ev('i=>__game.ui.open("society",i)', index)
            assert ev('shbody.scrollWidth===shbody.clientWidth && shtabs.scrollWidth===shtabs.clientWidth')
        page.set_viewport_size({'width': 1280, 'height': 800})
        ev('()=>{__game.view.resize();__game.setBuildingModels("classic")}')
        assert ev(SETUP, 'vigil')
        ev('()=>__game.view.watchMeeting()')
        print('Desktop, classic models', ev(CHECK), flush=True)
        shot('desktop')
        page.locator('#life').click()
        assert ev('__game.ui.panel.id==="society"')
        assert not errors, errors
        browser.close()
        print('Browser checks passed')


if __name__ == '__main__':
    main()

"""Exercise the built game from a new founding, real touch targets and accelerated ticks.
Run after npm run build. Pass --evidence DIR to capture the production screens.
"""
import argparse
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_crossing_touch import serve


def play(browser, evidence):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.goto("http://valley.local/")
    page.wait_for_function("window.valley && valley.loaded && !document.getElementById('boot')",
                           polling=200, timeout=120000)
    ev = page.evaluate
    ev("()=>document.fonts.ready")
    ev("valley.sound.enabled=false")

    def tap(act, scope="#panel"):
        selector = scope + ' [data-act="' + act + '"]'
        xy = ev("""sel=>{
          const el=[...document.querySelectorAll(sel)].find(e=>e.offsetWidth)
          if(!el)return null
          el.scrollIntoView({block:'center',behavior:'instant'})
          const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
          return [x,y,document.elementFromPoint(x,y)?.closest('button')?.dataset.act]
        }""", selector)
        assert xy and xy[2] == act, (act, xy, page.locator("#panel").inner_text())
        page.touchscreen.tap(*xy[:2])
        assert not errors, errors

    def nav(act):
        if ev("!!valley.page"):
            tap("close")
        tap(act, "#head" if act.startswith("resources:") else "#controls")

    def render():
        ev("""async()=>{
          const a=valley
          await Promise.all([...a.scene.models.values()])
          a.camera.now={...a.camera.to}
          a.camera.offset=a.page?.inspect&&!a.modal()
          a.scene.beforeStep(a.S)
          a.scene.render(a.S,.1,1)
          a.hud.refresh();a.hud.project()
        }""")

    def build(kind, plot):
        tap("place:"+kind)
        render()
        tap("site:"+str(plot), "#markers")
        tap("confirmSite", "#placement")
        assert ev("id=>valley.c.byId(id)?.type", plot) == kind

    def step(hours):
        ev("""hours=>{
          const a=valley,s=a.S
          a.c.advance(hours)
          if(a.scene.revision!==s.revision)a.scene.sync(s)
          a.hud.refresh()
        }""", hours)
        assert not ev("valley.c.stopped()")
        assert not errors, errors

    def capture(name, expected=None):
        if expected:
            panel = page.locator("#panel").inner_text()
            assert expected in panel and "undefined" not in panel, panel
            assert ev("""()=>{const el=document.querySelector('#panel .scroll')
                return el.scrollWidth<=el.clientWidth+1}""")
        print(name, ev("""()=>{const {S:s,c}=valley
          return [s.day,s.hour,s.res,c.byId(127).delivered,c.byId(54).bay,c.byId(21)?.delivered]
        }"""), flush=True)
        if evidence:
            render()
            page.wait_for_selector("#snack", state="hidden", timeout=15000)
            page.screenshot(path=str(evidence / (name+".png")))

    def dot(number):
        xy = ev("n=>valley.hud.atlas.hits.find(h=>h.action==='junction:'+n)", number)
        page.touchscreen.tap(xy["x"], xy["y"])

    assert ev("valley.S.founding && valley.S.beds===20 && !valley.c.byId(7)")
    tap("well", "#dispatch")
    tap("repair:turA")
    nav("build")
    tap("street")
    render()
    dot(0)
    dot(96)
    capture("01-road")
    tap("layStreet", "#placement")
    nav("build")
    tap("founding")
    capture("02-guide", "Hunting lodge")
    tap("plan:hunter")
    tap("place:hunter")
    render()
    capture("03-flats")
    tap("site:249", "#markers")
    tap("confirmSite", "#placement")
    step(28)
    assert ev("valley.S.streets['48-96'] && valley.S.people.some(p=>p.track>0)")
    nav("frontier")
    tap("field:127")
    capture("04-hunt", "Hunting party")
    # Save and resume mid-expedition via the same controls as a player.
    tap("close")
    tap("menu", "#head")
    tap("save")
    saved = ev("valley.S.time")
    page.reload()
    page.wait_for_function("window.valley && valley.loaded && !document.getElementById('boot')",
                           polling=200, timeout=120000)
    assert ev("valley.S.time") == saved
    assert ev("valley.S.people.some(p=>p.track>0)&&valley.S.streets['48-96']")
    step(35)
    nav("frontier")
    tap("field:127")
    assert ev("valley.c.byId(127).delivered>0")
    capture("05-cooked", "Meals stored")
    for kind, plot in (("lumber", 13), ("mine", 19)):
        nav("build")
        tap("tab:Supply")
        tap("plan:"+kind)
        build(kind, plot)
    step(46)
    assert ev("valley.S.day===5 && valley.c.byId(13).delivered>0")
    nav("frontier")
    tap("field:55")
    capture("06-grove", "Coppicing")
    nav("frontier")
    tap("field:54")
    tap("crew:54:1")
    tap("crew:54:1")
    step(22)
    assert ev("valley.c.byId(54).bay>0 && !valley.c.byId(54).delivered")
    capture("07-ore", "Needs Iron Foundry")
    tap("plan:foundry")
    build("foundry", 21)
    step(29)
    assert ev("valley.c.byId(21).delivered>0 && valley.c.byId(19).delivered>0")
    nav("resources:metal")
    capture("08-iron", "Iron Foundry 21")
    tap("building:3")
    tap("forge:3")
    step(14)
    nav("resources:metal")
    capture("09-forge", "Workshop 3")
    assert ev("valley.S.stockReadings.some(r=>r.use?.metal?.['Workshop 3']>0)")
    assert not errors, errors
    if evidence:
        (evidence / "Day-8.json").write_text(ev("valley.c.serialize()"))
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--evidence", type=Path)
    args = parser.parse_args()
    if args.evidence:
        args.evidence.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                     args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
        play(browser, args.evidence)
        browser.close()

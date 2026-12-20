"""Optional production-build smoke test with Chromium and Python Playwright.

Run npm run build first. Reads only crossing/dist under an isolated local origin.
Use --earlier-save with a v3 save that has a Master posted at Blackstep.
"""
import argparse
import json
import mimetypes
from pathlib import Path
import shutil
import subprocess
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "crossing/dist"
SAVE = "almond-valley.crossing.1"


def serve(route):
    url = urlparse(route.request.url)
    asset = (DIST / (url.path.strip("/") or "index.html")).resolve()
    if url.hostname == "valley.local" and asset.is_relative_to(DIST) and asset.is_file():
        route.fulfill(path=str(asset), content_type=mimetypes.guess_type(asset)[0] or "application/octet-stream")
    else:
        route.abort()


def test_build(browser, args):
    saves = json.loads(subprocess.check_output(["node", "tools/crossing_states.mjs"], cwd=ROOT))
    freight = json.loads(args.earlier_save.read_text()) if args.earlier_save else saves["freight"]
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/*", serve)
    # Use a controlled clock on software WebGL. The first frame, load,
    # touch dispatch, local storage and page restoration still run normally.
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.add_init_script("if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem(" +
                         json.dumps(SAVE) + "," + json.dumps(json.dumps(freight)) + ")}")
    evaluate = page.evaluate

    def ready():
        page.wait_for_function("window.valley && valley.scene.humans && !document.getElementById('boot')",
                               polling=200, timeout=120000)
        evaluate("()=>document.fonts.ready")
        evaluate("()=>{valley.sound.enabled=false}")
        assert not errors, errors

    def tap(action, scope="#panel"):
        selector = scope + ' [data-act="' + action + '"]'
        point = evaluate("""sel=>{
          const el=[...document.querySelectorAll(sel)].find(e=>e.getBoundingClientRect().width)
          if(!el)return null
          el.scrollIntoView({block:'center',behavior:'instant'})
          const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
          return [x,y,document.elementFromPoint(x,y)?.closest('button')?.dataset.act]
        }""", selector)
        assert point and point[2] == action, (action, point)
        page.touchscreen.tap(*point[:2])
        assert not errors, errors

    def nav(action):
        if evaluate("()=>!!valley.page"):
            tap("close")
        tap(action, "#controls")

    def check_width():
        assert evaluate("""()=>{
          const p=document.querySelector('#panel'),q=p.querySelector('.scroll')
          return !p.hidden&&p.scrollWidth<=p.clientWidth+1&&q.scrollWidth<=q.clientWidth+1&&
            p.getBoundingClientRect().bottom<=innerHeight+2
        }""")

    def restore(name):
        evaluate("""s=>{
          const a=valley
          a.clear();a.c=new a.c.constructor(s);a.camera.town=a.S;a.scene.reset(a.S);a.camera.home()
          a.speed=0;a.first=false;a.clean=false;a.review=false;a.hud.refresh()
        }""", saves[name])
        evaluate("async()=>{await Promise.all([...valley.scene.models.values()])}")

    page.goto("http://valley.local/")
    ready()
    assert evaluate("()=>valley.S.clickers[0].fieldId===53 && !!valley.S.society")
    nav("frontier")
    tap("field:53")
    tap("crew:53:1")
    tap("postFrame:0:free")
    assert evaluate("()=>valley.S.clickers[0].fieldId==null && valley.c.byId(53).slots===1")
    tap("postFrame:0:53")
    page.reload()
    ready()
    assert evaluate("()=>valley.S.clickers[0].fieldId===53 && valley.c.byId(53).slots===1")
    nav("frontier")
    tap("field:53")
    tap("postFrame:0:free")
    nav("research")
    tap("tab:Industry")
    check_width()
    nav("frontier")
    tap("tab:Trails")
    check_width()
    print("Freight, Master recall, saved assignments, research and trails passed", flush=True)

    for w, h in [(320, 568), (390, 844), (430, 932), (1366, 768), (844, 390)]:
        page.set_viewport_size({"width": w, "height": h})
        evaluate("()=>valley.scene.resize()")
        restore("freight")
        nav("well")
        tap("tab:Supply")
        if args.evidence and w == 390:
            args.evidence.mkdir(parents=True, exist_ok=True)
            page.wait_for_selector("#snack", state="hidden")
            evaluate("""()=>{
              const a=valley
              a.camera.now={...a.camera.to}
              a.scene.beforeStep(a.S)
              a.scene.render(a.S,.1,1);a.scene.render(a.S,.25,1)
              a.hud.refresh();a.hud.project()
            }""")
            page.screenshot(path=str(args.evidence / "supply.jpg"), type="jpeg", quality=92)
        check_width()
        tap("building:3")
        check_width()
        tap("valve:3")
        assert evaluate("()=>valley.c.byId(3).isolated")
        tap("valve:3")
        assert evaluate("()=>!valley.c.byId(3).isolated")
        nav("frontier")
        tap("field:55")
        check_width()
        nav("build")
        tap("well:Supply")
        check_width()
        tap("plan:foundry")
        check_width()
        tap("place:foundry")
        evaluate("()=>{valley.command('site:21');valley.hud.refresh();valley.hud.project()}")
        assert evaluate("""()=>{
          const panel=document.getElementById('placement')
          return valley.place.id===21&&!panel.hidden&&panel.scrollWidth<=panel.clientWidth+1&&
            panel.getBoundingClientRect().bottom<=innerHeight+2
        }""")
        tap("confirmSite", "#placement")
        assert evaluate("()=>valley.c.byId(21)?.type==='foundry'")
        evaluate("()=>{valley.command('building:13');valley.hud.refresh();valley.hud.project()}")
        assert evaluate("()=>!document.getElementById('mapInk').hidden")
        check_width()
        tap("freight:13")
        tap("destination:13:7")
        assert evaluate("()=>valley.c.byId(13).store===7")
        check_width()
        restore("walkout")
        nav("people")
        tap("society")
        check_width()
        tap("tab:Agreements")
        check_width()
        tap("community:promise")
        assert evaluate("()=>!!valley.S.society.promise && !valley.S.society.meeting")
        tap("community:rest")
        assert evaluate("()=>valley.S.society.rest")
        tap("community:recognize")
        tap("community:share")
        assert evaluate("()=>valley.S.society.table.recognized && valley.S.society.table.food===0")
        tap("tab:History")
        check_width()
        restore("table")
        nav("people")
        tap("society:Agreements")
        tap("askSeizure")
        tap("cancelSeizure")
        assert evaluate("()=>!valley.S.society.table.seized")
        tap("askSeizure")
        tap("community:seize")
        assert evaluate("()=>valley.S.society.table.seized")
        tap("community:recognize")
        assert evaluate("()=>valley.S.society.table.food===8")
        restore("watch")
        nav("people")
        tap("society")
        check_width()
        tap("person:" + saves["watch"]["society"]["meeting"]["lead"])
        check_width()
        tap("back")
        tap("watchStreet")
        assert evaluate("()=>valley.rate()===1 && !valley.page")
        tap("speed:0", "#time")
        assert evaluate("()=>valley.rate()===0")
        print(f"{w} × {h} · steam, freight, agreements, stores, journal, resident and gathering controls passed", flush=True)

    if args.evidence:
        args.evidence.mkdir(parents=True, exist_ok=True)
        page.set_viewport_size({"width": 390, "height": 844})
        evaluate("()=>valley.scene.resize()")
        for name in ("dance", "watch", "walkout"):
            restore(name)
            nav("people")
            tap("society")
            tap("watchStreet")
            evaluate("""()=>{
              const a=valley
              a.camera.now={...a.camera.to}
              a.scene.beforeStep(a.S)
              a.scene.render(a.S,.1,1);a.scene.render(a.S,.25,1)
              a.hud.refresh();a.hud.project()
            }""")
            page.screenshot(path=str(args.evidence / (name + ".jpg")), type="jpeg", quality=95)
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--earlier-save", type=Path)
    parser.add_argument("--evidence", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                      args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
        test_build(chromium, args)
        chromium.close()

"""Exercise the built game using established expedition saves, real touch targets and accelerated ticks.
Run after npm run build. Pass --evidence DIR to capture the production screens.
"""
import argparse
import json
import subprocess
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_crossing_touch import serve


def play(browser, evidence, scenario):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # This regression scenario starts with the original warehouse on plot 7.
    # The current founding scenario is exercised in check_founding.py.
    old = subprocess.check_output(["node", "--input-type=module", "-e",
        "import {Crossing} from './crossing/game.js';process.stdout.write(new Crossing().serialize())"],
        cwd=Path(__file__).resolve().parents[1], text=True)
    page.add_init_script("localStorage.setItem('almond-valley.crossing.1',"+json.dumps(old)+")")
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

    def capture(name, expected, scroll=0):
        panel = page.locator("#panel").inner_text()
        assert expected.lower() in panel.lower(), (expected, panel)
        assert "Stores full" not in panel and "undefined" not in panel, panel
        assert ev("""()=>{const el=document.querySelector('#panel .scroll')
            return el.scrollWidth<=el.clientWidth+1}""")
        print(name, ev("""()=>{const {S:s,c}=valley
          const fields=[53,54,57].map(id=>c.byId(id))
          const piles=Object.fromEntries(fields.map(f=>[f.kind,f.bay||0]))
          const received=Object.fromEntries(fields.map(f=>[f.kind,f.delivered]))
          return {day:s.day,hour:s.hour,piles,received,iron:s.res.metal,coal:s.res.coal,beds:s.beds}
        }"""), flush=True)
        if evidence:
            render()
            page.wait_for_selector("#snack", state="hidden")
            ev("y=>document.querySelector('#panel .scroll').scrollTop=y", scroll)
            page.screenshot(path=str(evidence / (name+".png")))

    def advance(hours, condition="false"):
        # Check all three production chains at every ordinary quarter-hour
        # step, including raw and finished loads on parked carriers.
        ev("""hours=>{
          const a=valley,s=a.S,c=a.c
          const sources=[[54,'metal',386,21,.8],[53,'coal',186,20,1],[57,'scrap',74,23,.8]]
          for(let i=0;i<hours*4&&!c.stopped();i++){
            c.step()
            const b=c.byId(21),loads=[...s.people,...s.clickers]
            const carried=(site,key)=>loads.filter(p=>p.pack?.site===site&&p.pack.key===key)
              .reduce((n,p)=>n+p.pack.n,0)
            for(const [site,raw,initial,plant,yieldRate] of sources){
              const f=c.byId(site),works=c.byId(plant),key=raw==='scrap'?'metal':raw
              const left=raw==='scrap'?s.scrap:s.stocks[raw]
              const total=left+(f.bay||0)+f.delivered+carried(site,key)
              const bins=c.stores.reduce((n,b)=>n+(b.bins[key]||0),0)
              if(Math.abs(total-initial)>1e-6||Math.abs(bins-s.res[key])>1e-6)
                throw Error(raw+' inventory mismatch at '+s.time)
              if(works){
                const made=(f.delivered-(works.inBay?.[raw]||0))*yieldRate
                const delivered=(works.delivered||0)-(works.partsDelivered||0)
                if(Math.abs(made-(works.outBay||0)-delivered-carried(plant,key))>1e-6)
                  throw Error(raw+' processing mismatch at '+s.time)
              }
            }
            if(""" + condition + """)break
          }
          if(a.scene.revision!==s.revision)a.scene.sync(s)
          a.hud.refresh()
        }""", hours)
        assert not errors, errors

    nav("frontier")
    tap("field:54")
    if scenario != "unrepaired":
        if scenario == "iron":
            capture("00-alert", "Low water · turbine stalled", 147)
        tap("well")
        tap("repair:turA")
        nav("resources:metal")
        tap("building:3")
        tap("forge:3")
        nav("frontier")
        if scenario == "scrap":
            tap("field:57")
            for _ in range(5):
                tap("crew:57:1")
            tap("postFrame:0:57")
            advance(20, "c.byId(57).bay>=20")
            capture("13-scrap", "Scrap stockpile full")
            tap("plan:salvage")
            build("salvage", 23)
            advance(60, "c.byId(23).delivered>0")
            assert ev("valley.c.byId(23).delivered>0 && valley.S.res.metal>32")
            nav("resources:metal")
            tap("building:23")
            capture("14-reclamation", "delivered", 86)
            nav("resources:metal")
            capture("15-recovered", "Reclamation Workshop")
            page.close()
            return
        tap("field:54")
    for _ in range(5):
        tap("crew:54:1")
    tap("postFrame:0:54")
    if scenario == "unrepaired":
        advance(72)
        capture("unrepaired", "Water depleted")
        assert ev("valley.c.byId(54).bay===30 && Math.abs(valley.S.res.metal-34)<1e-6")
        nav("build")
        tap("plan:frontier")
        build("frontier", 11)
        nav("build")
        tap("jobs")
        capture("no-builders", "No free builders")
        page.close()
        return

    advance(5)
    capture("01-extraction", "Mining iron ore")
    advance(4)
    capture("02-stockpile", "Iron ore stockpile full")
    tap("plan:foundry")
    build("foundry", 21)
    advance(60, "loads.some(p=>p.pack?.site===54)")
    nav("frontier")
    tap("field:54")
    tap("tab:Freight")
    capture("03-freight", "24 iron ore")
    tap("clicker:0")
    tap("park:0")
    tap("back")
    capture("03-parked", "Clicker 1 · Parked")
    tap("clicker:0")
    tap("park:0")
    tap("back")
    tap("building:21")
    advance(16, "b.throughput===6")
    capture("04-smelting", "Processing", 86)
    tap("valve:21")
    capture("05-closed", "Valve closed")
    tap("valve:21")
    advance(12, "b.throughput===3 && loads.some(p=>p.pack?.site===21)")
    capture("06-delivery", "up to 3/h", 86)
    assert ev("valley.S.res.metal===26")
    advance(8, "b.delivered>0")
    assert ev("valley.S.res.metal>26")
    tap("freight:21")
    tap("bins:7")
    capture("07-storage", "Iron")
    tap("resources:metal")
    tap("building:3")
    tap("forge:3")
    advance(8, "c.byId(3).output>0")
    nav("resources:metal")
    capture("08-consumption", "Production use")
    nav("frontier")
    tap("field:54")
    tap("postFrame:0:free")
    nav("build")
    tap("plan:frontier")
    build("frontier", 11)
    for _ in range(8):
        if ev("valley.S.time>=108 || valley.S.lost"):
            break
        advance(108-ev("valley.S.time"))
        if ev("valley.S.incident"):
            tap("resolve:0", "#dialog")
    assert ev("valley.S.beds===24 && valley.S.day===5 && !valley.S.lost")
    nav("people")
    capture("09-housing", "24 / 24")
    nav("resources:metal")
    capture("09-day-five", "Needs coal")
    # The Foundry has run through the original coal. Work Blackstep by
    # hand, then screen that pile and resume smelting using its first load.
    tap("field:54")
    for _ in range(5):
        tap("crew:54:-1")
    nav("frontier")
    tap("field:53")
    for _ in range(3):
        tap("crew:53:1")
    tap("postFrame:0:53")
    advance(18, "c.byId(53).bay>=28")
    capture("10-coal", "Raw coal stockpile full")
    tap("postFrame:0:free")
    for _ in range(3):
        tap("crew:53:-1")
    tap("plan:mine:53")
    build("mine", 20)
    for _ in range(6):
        advance(36, "c.byId(20).delivered>0 && b.throughput>0")
        if ev("valley.S.incident"):
            tap("resolve:0", "#dialog")
        if ev("valley.c.byId(20).delivered>0 && valley.c.byId(21).throughput>0"):
            break
    assert ev("valley.c.byId(20).delivered>0 && valley.c.byId(21).throughput>0")
    nav("resources:coal")
    tap("building:20")
    capture("11-pithead", "delivered", 86)
    nav("resources:metal")
    tap("building:21")
    capture("12-restarted", "Processing", 86)
    assert not errors, errors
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
        for scenario in ("scrap", "iron", "unrepaired"):
            play(browser, args.evidence, scenario)
        browser.close()

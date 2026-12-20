"""Run from the repository root with Python Playwright and a local Chromium.
Compare the working tree against a trusted baseline from the same repo.
"""
import shutil
import statistics
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

path = "bay-calendar/index.html"
before = subprocess.check_output(["git", "show", "0feedb7:"+path]).decode()
after = Path(path).read_text()
start, end = "function paint48(", "window.paint13=paint48;"
previous = before[before.index(start):before.index(end)]
# Isolate the reference projection cache while sharing decoded day/night pixels.
hooks = """
window.reference = (() => {
 let grid48={values:new Float64Array(0)};
 """+previous+"""
 return paint48;
})();
window.rgba = () => frame48.data;
window.mapsReady = () => !!(sheets.day && sheets.dark);
"""
assert after.count(end)==1
html = after.replace(end, hooks+end)
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which("chromium"))
    p = browser.new_page(reduced_motion="reduce")
    errors = []
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.route("**/*",lambda r:r.fulfill(body=html,content_type="text/html;charset=utf-8")
            if r.request.is_navigation_request() else r.abort())
    p.goto("https://omnidraglobal.com/bay-calendar/",wait_until="domcontentloaded")
    p.wait_for_function("window.mapsReady?.()")
    p.evaluate("""()=>{
      const c=document.createElement('canvas'); c.width=c.height=400;
      const g=c.getContext('2d');
      window.frameTest=(fn,k)=>{
        const light=k%11===0?null:k%7===0?[0,0,k%2?1:-1]:
          [Math.cos(k),Math.sin(k),Math.cos(2*k)];
        const radius=k%19===0?119:182;
        if(!fn(400,400,200,200,radius,true,g,(-180+k*37.279)%360,16,'twilight',light))
          throw Error('missing textures');
        return rgba()
      };
      for(let k=0;k<144;k++){
        const ref=frameTest(reference,k).slice(),actual=frameTest(paint13,k);
        if(ref.length!==actual.length)throw Error('dimensions');
        for(let i=0;i<ref.length;i++){
          if(ref[i]!==actual[i])throw Error('frame '+k+' byte '+i);
        }
      }
    }""")
    print("144 identical RGBA frames")
    runs=[]
    for j in range(8):
        runs.append(p.evaluate("""r=>{
          const t=[];
          for(let k=0;k<2;k++){
            const i=(k+r)%2,fn=[reference,paint13][i];
            frameTest(fn,1);
            const start=performance.now();
            for(let j=0;j<24;j++)frameTest(fn,1+j%18);
            t[i]=(performance.now()-start)/24
          }
          return t
        }""",j))
    print("Median ms/frame before and after",*[statistics.median(x) for x in zip(*runs)])
    # In-place edits, equal dates, replacement, deletion and source filters.
    p.evaluate("""()=>{
      const event={...EVENTS[10],by:2001999,m:3,d:4,c:'wiki',era:'contemporary'};
      WIKI_EVENTS.push(event,{...event,n:'other'});
      for(const mutate of [()=>{},()=>event.by++,()=>event.m++,()=>event.d++,
        ()=>WIKI_EVENTS.reverse(),()=>WIKI_EVENTS.pop(),()=>tleShowWiki=false]){
        mutate();tleRender();
        const sorted=tleFilteredEvents().sort(order35);
        if(sorted.length!==tleKbdList.length||sorted.some((e,i)=>e!==tleKbdList[i]))
          throw Error('stale event order');
      }
    }""")
    assert not errors, errors
    print("Timeline order matches fresh sorts")
    browser.close()

"""Run from repository root with Python Playwright, Chromium and baseline b099109."""
import sys
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

reference = subprocess.check_output(['git','show','b099109:work/coil.js']).decode()
candidate = Path('work/coil.js').read_text()

def fixture(script):
    # Bypass scheduling only. Exercise the real frame math, paths and images.
    if 'function paint(p)' in script:
        # Newer builds share a pose renderer with the idle cache builder.
        code = script[script.index('const link ='):script.index('  if(link){')]
        code = code.replace('if(baking)return p=>{paint(p);return canvas};',
                            'return p=>{paint(p);return canvas};')
        return "async()=>{"+code+"""
        head.src='/work/coil-rest.webp';poses.src=atlasURL;loadDetail();warmScales();
        await Promise.all([head,poses,hd,scaleMap].map(m=>m.decode()));
        return flight({x:.43,y:.05});
        }"""
    start = script.index('const link =')
    end = script.index('    function draw(now){')
    body = script.index('      if(p===1 || reduce.matches)', end)
    stop = script.index('      raf=requestAnimationFrame(draw);', body)
    return """async()=>{
      """+script[start:end]+"""
      function draw(p){
      """+script[body:stop]+"""
      }
      return p=>{draw(p);return canvas};
    }
    head.src='/work/coil-rest.webp';poses.src=atlasURL;loadDetail();warmScales();
    await Promise.all([head,poses,hd,scaleMap].map(m=>m.decode()));
    return flight({x:.43,y:.05});
    }"""

def serve(route):
    path = urlparse(route.request.url).path
    if route.request.is_navigation_request():
        route.fulfill(body='<body></body>',content_type='text/html')
    elif path.startswith('/work/coil-') and path.endswith('.webp'):
        route.fulfill(path='work/'+Path(path).name)
    else:
        route.abort()

with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=shutil.which('chromium'))
    for width,height,ratio in [(1366,768,1),(390,844,2),(1536,864,1.25)]:
        page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=ratio)
        page.route('**/*',serve)
        page.goto('https://omnidraglobal.com/')
        for i,source in enumerate([reference,candidate]):
            page.evaluate('async()=>{window.draw'+str(i)+'=await ('+fixture(source)+')()}')
        print(width,page.evaluate("""()=>{
          let total=0;
          for(const t of [.012,.07,.13,.211,.317,.444,.59,.705,.749,.77,.79,.8,.81,.818,.823,.83,.844,.862,.878,.901,.936,.97,.99]){
            const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            const a=pixels(draw0(t)),b=pixels(draw1(t));
            if(a.length!==b.length||t<.85&&!a.some(x=>x))throw Error('invalid frame '+t);
            for(let i=0;i<a.length;i++)if(a[i]!==b[i])throw Error('frame '+t+' byte '+i);
            total+=a.length;
          }
          return total+' identical RGBA bytes'
        }"""))
        if width == 1366 and '--cache' in sys.argv:
            page.evaluate(candidate.replace('  if(link){', """
              window.bake=bake;
              window.replay=playback;
              head.src='/work/coil-rest.webp';
              poses.src=atlasURL;
              loadDetail();
              return;
              if(link){"""))
            print(page.evaluate("""async()=>{
              const start={w:1366,h:768,dpr:1,x:.43,y:.05,cached:true};
              if(!await bake(start,new AbortController().signal,()=>false))
                throw Error('Failed to prepare frames');
              const stream=replay(start),target=document.createElement('canvas');
              target.width=start.w;
              target.height=start.h;
              const g=target.getContext('2d');
              const pixels=c=>c.getImageData(0,0,start.w,start.h).data;
              for(let i=0;i<152;i++){
                let image=stream.at(i);
                for(let wait=0;!image && wait<100;wait++){
                  await new Promise(done=>setTimeout(done,10));
                  image=stream.at(i);
                }
                if(!image)throw Error('Missing frame '+i);
                g.clearRect(0,0,start.w,start.h);
                g.drawImage(image,0,0);
                const a=pixels(draw0(i/152).getContext('2d')),b=pixels(g);
                for(let j=0;j<a.length;j++)
                  if(a[j]!==b[j])throw Error('cache frame '+i+' byte '+j);
              }
              stream.clear();
              return '152 cached frames matched the reference';
            }"""))
        page.close()
    browser.close()

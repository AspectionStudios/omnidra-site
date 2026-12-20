"""Run at repository root with Chromium and Python Playwright."""
import shutil
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

phases = (.32, .48, .68, .74, .76, .761, .818, .83, .89, .99)
reference = subprocess.check_output(['git', 'show', '58ea6f2:work/coil.css']).decode()
candidate = Path('work/coil.css').read_text()
script = Path('work/coil.js').read_text()
recoil = script[script.index('function recoil('):script.index('function lens(')]


def capture(browser, width, height, scale, css):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            device_scale_factor=scale)
    # A high-contrast pattern exposes even slight changes in resampling.
    page.set_content('<style>' + css + """
      body{margin:0;height:100vh;background:#163}
      .coil-arrival body{background:repeating-linear-gradient(30deg,#fff,#ffd 7px,#199 40px)}
      </style><body></body>""")
    page.evaluate("""async()=>{
      const vt=document.startViewTransition(()=>document.documentElement.classList.add('coil-arrival'));
      await vt.ready;
      window.gate=document.getAnimations().find(x=>x.animationName==='open-gate');
      gate.pause();
      await gate.ready;
    }""")
    shots = []
    for t in phases:
        page.evaluate('async t=>{' + recoil + """
          recoil(t);
          gate.currentTime=t*2530;
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        }""", t)
        shots.append(page.screenshot())
    page.close()
    if len(set(shots)) < 6:
        raise RuntimeError('Reveal or recoil did not animate')
    return shots


with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=shutil.which('chromium'))
    for viewport in [(1366,768,1), (390,844,2), (1536,864,1.25)]:
        before = capture(browser, *viewport, reference)
        after = capture(browser, *viewport, candidate)
        for phase, a, b in zip(phases, before, after):
            if a != b:
                raise AssertionError(f'{viewport} changed at {phase}')
        print(viewport, 'matched', len(phases), 'transition screenshots')
    browser.close()

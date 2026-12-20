# Celestial Coil

The head uses a Blender sculpture with a hinged mandible. Thirteen poses share a 4 × 4 WebP sheet with 384 × 288 cells. From the repository root, run the commands below with Blender 4.3 and Python with Pillow.

```sh
blender -b --factory-startup -t 2 -P src/coil/sculpt.py -- /tmp/coil-poses
python3 src/coil/pack.py /tmp/coil-poses work/coil-poses.webp
cp work/coil-poses.webp src/web/work/
```

The page draws neighboring poses into a canvas, using the first Blender pose while the sheet loads. Both pages load the pose sheet only for the calendar or a return flight. The rest of the dragon follows a cubic spine. A two-link analytic solver places each wrist, with offset phases for opposite feet.

## Rendering references

- [Filament material model](https://google.github.io/filament/main/filament.html) explains metallic reflections and roughness. The head uses Cycles materials. The procedural body approximates directional lighting with a precomputed texture.
- [Three.js CCDIKSolver](https://threejs.org/docs/pages/CCDIKSolver.html) and [TubeGeometry](https://threejs.org/docs/pages/TubeGeometry.html) informed the joint and path comparisons. The browser needs no additional 3D library.
- [MDN canvas optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) covers caching repeated geometry. [Canvas compositing](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation) describes the additive lighting used for the pearl.
- [Chrome cross-document transitions](https://developer.chrome.com/docs/web-platform/view-transitions/cross-document) explains the early registration of the page reveal listener and navigation timing.

## High-resolution flight

Generate the optional 768 × 576 poses with four times the base pixel count using the same workflow.

```sh
blender -b --factory-startup -t 2 -P src/coil/sculpt.py -- /tmp/coil-detail hd
python3 src/coil/pack.py /tmp/coil-detail work/coil-hd.webp hd
convert work/coil-hd.webp -crop 768x576+0+0 +repage -resize 192x144 -quality 95 work/coil-rest.webp
cp work/coil-hd.webp work/coil-rest.webp src/web/work/
```

The small sheet stays available during decoding and when the browser requests reduced data. The fan uses vector paths for close-ups. Its lens crossing occurs at 81.8% of the flight and drives the transform on the incoming page. Reduced motion bypasses the flight.

Run `python src/coil/scales.py` with Node and Pillow after changing the procedural scale renderer. It regenerates both copies of the lossless lighting sheet and verifies every RGBA byte. Cold or failed requests can still use the original shader.

## Chromebook frame pacing

Run `python src/coil/compare-flight.py` with Chromium and Playwright from the repository root for a fixed-pose regression against b099109. The test bypasses the clock so it can compare 23 poses including the lens contact at three viewport sizes. The separate site test checks the worker's complete WebAssembly state against the original field warmup. Retest this if the Zig module adds mutable state outside linear memory.

The launch uses the first animation frame after view-transition readiness and texture preparation. Chromium can send a frame timestamp earlier than image decode completion. Starting both from the same callback avoids negative time jumps. Up to 600 ms of a stall can be recovered while the reveal radius is constant. Navigation is still native. The background worker is limited to return flights. Worker errors and timeouts fall back to the original 90 steps.

The tail uses manual loop-invariant code motion on the affine side and sample loops, keeping stroke order and double precision. Related research covers [polyhedral scheduling](https://arxiv.org/abs/2612.08368) and [batch-invariant kernels](https://arxiv.org/abs/2611.05871). A WebGPU prototype on Chromium SwiftShader matched across 32, 64, 128 and 256 lanes, but differed from the CPU reference on 2,316 of 3,384 coordinate components at impact. It is excluded from production. [Nacrith](https://arxiv.org/abs/2602.19626) addresses probability-table precision in arithmetic coding. This flight uses WebP textures and Canvas 2D.

## Return animation cache

On eligible desktop viewports, the calendar prepares 152 transparent PNGs during idle time using the live renderer. Cache Storage holds one sequence per origin, capped at 128 MiB of PNG data. The home page starts with four to eight frames, depending on available pixel budget. It adds at most one slot every seven poses from frame 24 to a maximum of 14, maintaining the lead through the final poses. The target for resident RGBA pixels is 57 MiB, reduced to 33 MiB on devices reporting at most 2 GiB of memory, with a minimum of four slots. Missing frames render live. Navigation never waits for preparation.

When changing flight geometry, textures or timing, bump the frame cache version in both copies of coil.js and update the script URLs on both pages. Test an immediate click, a return after preparation, and a viewport resize before clicking. In each case the home page should release the flight canvas and finish the transition.

Run `python3 src/coil/compare-flight.py --cache` to compare all 152 decoded frames against the reference renderer at 1366 × 768 in Chromium.

Run `python3 src/coil/compare-reveal.py` with Chromium and Python Playwright to compare the reveal and recoil against the stylesheet from 58ea6f2. This uses a paused view transition over a high-contrast pattern at three viewport sizes. The canvas comparison alone cannot detect resampling of the underlying page.

## On-device diagnostics

Both Work and the plain `/bay-calendar/` URL show the Dragon test switch. It defaults to On. Toggle it Off to skip the report for this visit. Wait for the cache badge to say **Cache ready** or **Live**, then use the return link in the same tab. Click earlier to test a cold return. The home page consumes the one-time test flag from the existing session handoff. The report stays in memory and copies only on request.

The report groups callback intervals by the starting pose. Launch covers the first 20%. Tail strike covers 75% through just before 90% of the motion. A cache hit means the renderer drew a prepared bitmap. A long interval can include browser scheduling and other work. These timings do not measure GPU presentation or identify a single cause. Clock adjustment measures time added by the existing stall recovery logic.

Keep the Work link, calendar link, return URL, script versions and diagnostic release label in sync. Test the entire public route starting from the homepage and verify the report label. The return page restores the clean home URL without reloading.

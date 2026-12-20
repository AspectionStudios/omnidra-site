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

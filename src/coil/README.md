# Celestial Coil

The head uses a Blender sculpture with a hinged mandible. Thirteen poses share a 4 × 4 WebP sheet with 384 × 288 cells. From the repository root, run the commands below with Blender 4.3 and Python with Pillow.

```sh
blender -b --factory-startup -t 2 -P src/coil/sculpt.py -- /tmp/coil-poses
python3 src/coil/pack.py /tmp/coil-poses work/coil-poses.webp
cp work/coil-poses.webp src/web/work/
```

The page draws neighboring poses into a canvas, using the existing SVG while the sheet loads. Both pages load the pose sheet only for the calendar or a return flight. The rest of the dragon follows a cubic spine. A two-link analytic solver places each wrist, with offset phases for opposite feet.

## Rendering references

- [Filament material model](https://google.github.io/filament/main/filament.html) explains metallic reflections and roughness. The head uses Cycles materials. The procedural body approximates directional lighting with a precomputed texture.
- [Three.js CCDIKSolver](https://threejs.org/docs/pages/CCDIKSolver.html) and [TubeGeometry](https://threejs.org/docs/pages/TubeGeometry.html) informed the joint and path comparisons. The browser needs no additional 3D library.
- [MDN canvas optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) covers caching repeated geometry. [Canvas compositing](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation) describes the additive lighting used for the pearl.
- [Chrome cross-document transitions](https://developer.chrome.com/docs/web-platform/view-transitions/cross-document) explains the early registration of the page reveal listener and navigation timing.

"""Regenerate the lossless scale atlas with Node and Pillow from the browser fallback."""
from pathlib import Path
import subprocess
from PIL import Image

root = Path(__file__).resolve().parents[2]
source = (root/'src/web/work/coil.js').read_text()
render = source[source.index('function renderScales'):source.index('function scales()')]
shim = """
const clamp = n => Math.max(0,Math.min(1,n));
const document = {createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:p=>process.stdout.write(p.data)
})})};
"""
raw = subprocess.check_output(['node','-e',shim + render + 'renderScales(96,216,24)'])
image = Image.frombytes('RGBA',(96*24,216),raw)
path = root/'src/web/work/coil-scales.webp'
image.save(path, lossless=True, method=6, exact=True)
assert Image.open(path).convert('RGBA').tobytes() == raw
(root/'work'/path.name).write_bytes(path.read_bytes())

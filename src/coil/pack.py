"""Usage: python pack.py /tmp/poses work/coil-poses.webp"""
from pathlib import Path
import sys
from PIL import Image
w,h=(768,576) if 'hd' in sys.argv else (384,288)
out=Image.new('RGBA',(w*4,h*4))
for i in range(13):
    im=Image.open(Path(sys.argv[1])/f'{i}.png').convert('RGBA')
    assert not im.getpixel((0,0))[3]
    out.paste(im.resize((w,h), Image.Resampling.LANCZOS), (w*(i%4),h*(i//4)))
out.save(sys.argv[2],quality=91,method=6)

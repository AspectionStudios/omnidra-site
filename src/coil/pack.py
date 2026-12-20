"""Usage: python pack.py /tmp/poses work/coil-poses.webp"""
from pathlib import Path
import sys
from PIL import Image
out=Image.new('RGBA',(384*4,288*4))
for i in range(13):
    im=Image.open(Path(sys.argv[1])/f'{i}.png').convert('RGBA')
    assert not im.getpixel((0,0))[3]
    out.paste(im.resize((384,288), Image.Resampling.LANCZOS), (384*(i%4),288*(i//4)))
out.save(sys.argv[2],quality=89,method=6)

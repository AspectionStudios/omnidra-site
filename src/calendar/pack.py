"""Replace embedded JSON with reversible delta streams. Run on unpacked calendar HTML."""
import base64,json,math,re,sys
from pathlib import Path

def pack(key,raw):
    data=json.loads(raw)
    stream=bytearray()
    def put(n):
        assert isinstance(n,int) and abs(n)<2**30
        n=n*2 if n>=0 else -2*n-1
        while n>=128:
            stream.append(128|(n&127))
            n>>=7
        stream.append(n)
    def polygon_set(polys):
        for poly in polys:
            for j,ring in enumerate(poly):
                prev=[0,0]
                for pair in ring:
                    assert len(pair)==2
                    for i,v in enumerate(pair):
                        n=round(v*100)
                        assert n/100==v and abs(n)<=18000
                        negzero=n==0 and math.copysign(1,v)<0
                        put(-40000 if negzero else n-prev[i])
                        prev[i]=n
                poly[j]=len(ring)
    for row in data:
        if key=='cities75':
            assert len(row)==55
            last=step=0
            for v in row[4:]:
                put(v-last-step)
                step,last=v-last,v
            del row[4:]
        elif key=='borders7':
            for item in row[2]:polygon_set(item[2])
        else:polygon_set(row[1])
    return json.dumps([data,base64.b64encode(stream).decode()],ensure_ascii=False,separators=(',',':')).replace('</','<\\/')

def replace(m):
    if m[3].endswith('"]'):raise ValueError('Already packed')
    return m[1]+pack(m[2],m[3])+'</script>'

if __name__=='__main__':
    source=Path(sys.argv[1]).read_text()
    source,count=re.subn(r'(<script type="application/json" id="(cities75|borders7|paleo7)">)(.*?)</script>',replace,source)
    assert count==3
    Path(sys.argv[2]).write_text(source)

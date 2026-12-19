// Coordinates are local to the cover. The canvas extends 12% beyond each edge.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = new Map();
const tau = 2 * Math.PI;
const clamp = x => Math.max(0, Math.min(1, x));
function dot(c,x,y,r,color) {
  c.fillStyle=color;
  c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,'transparent');
  dot(c,x,y,r,g);
}
function line(c,points,color,width=1) {
  c.beginPath();
  for(const [x,y] of points) c.lineTo(x,y);
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
// Sample narrow strips of the original cover without touching the trailer or Tab.
function shift(c,img,w,h,y,height,dx) {
  if (!img.naturalWidth || y < 0 || y+height > h) return;
  const scale=img.naturalHeight/h;
  c.drawImage(img,0,y*scale,img.naturalWidth,height*scale,dx,y,w,height);
}
function circuit({c,w,h,p,img},t) {
  if(p) {
    c.save(); c.beginPath(); c.rect(0,0,w,h); c.clip();
    for(let j=0;j<6;j++) shift(c,img,w,h,p.y-18+j*6,2,6*Math.sin(t*12+j*2));
    c.restore();
  }
  const cyan='#71f6ff';
  for(let i=0;i<4;i++) {
    const y=h*(.48+i*.064);
    const path=[[w*.82,y+32],[w*.89,y+32],[w*.89+32,y],[w*1.12,y]];
    line(c,path,'#6df4ff88');
    dot(c,...path[0],2,cyan);
    c.setLineDash([15,175]); c.lineDashOffset=-((t*74+i*47)%190);
    c.strokeStyle='#ceffff'; c.lineWidth=2; c.stroke(); c.setLineDash([]);
  }
  const x=w*.829,y=h*.791;
  glow(c,x,y,32+8*Math.sin(t*4),'#35eeff96');
  for(let j=0;j<3;j++) {
    const a=(t*.46+j/3)%1;
    c.beginPath(); c.arc(x,y,w*(.036+.19*a),Math.PI*.95,Math.PI*1.86);
    c.strokeStyle='rgba(87,241,255,'+(.82*(1-a))+')'; c.stroke();
  }
  if(p) {
    const a=Math.atan2(p.y-y,p.x-x);
    line(c,[[x,y],[x+Math.cos(a)*70,y+Math.sin(a)*70],[p.x,p.y]],'#8ffaff94');
    glow(c,p.x,p.y,56,'#22edff80');
    dot(c,p.x,p.y,3,'white');
  }
}
function thermal({c,w,h,p,trail,img},t) {
  const x=w*(.5-.47*Math.cos(t*.86));
  for(let i=0;i<4;i++) {
    const y=h*(.48+i*.064);
    line(c,[[-w*.12,y],[i*5,y],[20+i*5,y-20],[42+i*5,y-20]],'#ffad7399');
    dot(c,42+i*5,y-20,2,'#ffcd92');
  }
  c.save(); c.beginPath(); c.rect(0,0,w,h); c.clip();
  if(p) {
    c.save(); c.beginPath(); c.arc(p.x,p.y,w*.15,0,tau); c.clip();
    for(let j=-18;j<18;j++) shift(c,img,w,h,p.y+j*4,4,4*Math.sin(t*6+j*.42)*(1-Math.abs(j)/18));
    c.restore();
  }
  const band=c.createLinearGradient(x-w*.35,0,x,0);
  band.addColorStop(0,'transparent');band.addColorStop(.8,'#ff3a5e20');band.addColorStop(1,'#ff963c55');
  c.fillStyle=band;c.fillRect(x-w*.35,0,w*.35,h);
  line(c,[[x,0],[x,h]],'#ffbe76b0');
  function heat(a,b,r,k) {
    const g=c.createRadialGradient(a,b,0,a,b,r);
    for(const [stop,col] of [[0,'#fffda7'],[.22,'#ffb126'],[.48,'#ff4522'],[.75,'#e01872a0'],[1,'#8200ff00']]) g.addColorStop(stop,col);
    c.globalAlpha=k;dot(c,a,b,r,g);
  }
  heat(w*.21,h*.61,w*.16,.46+.21*Math.cos(t*2));
  for(const point of trail) heat(point.x,point.y,w*.085,.12*clamp(1-(t-point.t)/.85));
  if(p) heat(p.x,p.y,w*.12,.58);
  c.restore();
}
function space({c,w,h,p},t) {
  const x=.065*w,y=.09*h,r=w*.068;
  for(let i=1;i<=135;i++) {
    let a=((i*37.31+t*.008)%1.24-.12)*w,b=((i*i*13.71)%1.24-.12)*h;
    if(p) {
      const dx=a-p.x,dy=b-p.y,f=2400/(dx*dx+dy*dy+480);
      a+=dx*f; b+=dy*f;
    }
    if(a<0||a>w||b<0||b>h||p&&Math.hypot(a-p.x,b-p.y)<105)
      dot(c,a,b,.65+i%3*.36,'#d0f2ffbc');
  }
  if(p) glow(c,p.x,p.y,90,'#589ff542');
  c.save();c.translate(x,y);c.rotate(-.38);
  function orbit(start) {
    c.beginPath();c.ellipse(0,0,r*2.1,r*.52,0,start,start+Math.PI);
    c.strokeStyle='#a3dafaac';c.lineWidth=1.25;c.stroke();
  }
  glow(c,0,0,r*1.62,'#499afcbb');orbit(Math.PI);
  const g=c.createRadialGradient(-.38*r,-.35*r,0,0,0,r);
  g.addColorStop(0,'#82d8ff');g.addColorStop(.48,'#286396');g.addColorStop(.9,'#061331');g.addColorStop(1,'#5286bb');
  dot(c,0,0,r,g);orbit(0);
  const a=t*.84;
  if(Math.sin(a)>0||Math.abs(Math.cos(a))>.48) dot(c,2.1*r*Math.cos(a),.52*r*Math.sin(a),3,'#ffdd94');
  c.restore();
}
function rift({c,w,h,p},t) {
  for(let i=0;i<2;i++) {
    c.save();
    if(i){c.translate(w,h);c.rotate(Math.PI)}
    const path=[[-.055*w,.36*h],[.019*w,.16*h],[-.009*w,.18*h],[.082*w,-.049*h],[.076*w,.008*h],[.21*w,-.096*h]];
    line(c,path,'#ff51c440',9);line(c,path,'#ff83cf',3);line(c,path,'#fff7bf');
    for(let j=0;j<14;j++) {
      const a=j*7.13+t*.65;
      let x=w*(.19*Math.cos(j*1.31)+.09),y=h*(.29*Math.sin(j*1.31)+.19)+Math.sin(a)*7;
      if(x>0&&y>0) continue;
      if(p) {
        const dx=x-(i?w-p.x:p.x),dy=y-(i?h-p.y:p.y);
        const f=clamp(1-Math.hypot(dx,dy)/180);
        x+=f*dx*.6;y+=f*dy*.6;
      }
      c.save(); c.translate(x,y);c.rotate(a);c.scale(w/540,w/540);
      c.fillStyle=['#ffa768','#ff88ce','#76ebff'][j%3];
      c.beginPath();c.moveTo(-5,-4);c.lineTo(6,0);c.lineTo(-3,6);c.fill();c.restore();
    }
    c.restore();
  }
}
const render = {ghostwire:circuit,heatsense:thermal,'bay-calendar':space,'rift-rascal':rift};
let request=0,last=-100;
function schedule() {
  if(!request&&!document.hidden) request=requestAnimationFrame(draw);
}
function draw(now) {
  request=0;
  const still=motion.matches;
  if(!still && now-last<32) return schedule();
  last=now;
  let active=false;
  for(const s of scenes.values()) {
    if(!s.visible) continue;
    active=true;
    const {frame,canvas,c,article}=s;
    const w=s.w=frame.offsetWidth,h=s.h=frame.offsetHeight;
    if(!w||!h) continue;
    const ratio=Math.min(devicePixelRatio,1.6);
    const width=Math.round(w*1.24*ratio),height=Math.round(h*1.24*ratio);
    if(canvas.width!==width||canvas.height!==height) {
      canvas.width=width;canvas.height=height;
    }
    const near=still ? .65 : clamp(1-Math.abs(frame.getBoundingClientRect().top+h/2-innerHeight/2)/innerHeight*1.6);
    if(Math.abs(near-s.near)>.01) {
      s.near=near;article.style.setProperty('--near',near);
    }
    c.setTransform(ratio,0,0,ratio,w*.12*ratio,h*.12*ratio);
    c.clearRect(-w*.13,-h*.13,w*1.26,h*1.26);
    s.trail=s.trail.filter(q=>now/1000-q.t<.85);
    s.paint(s,still?1:now/1000+near*.22);
  }
  if(active&&!still) schedule();
}
const observer=new IntersectionObserver(entries=>{
  for(const e of entries) scenes.get(e.target).visible=e.isIntersecting;
  schedule();
});
const resize=new ResizeObserver(schedule);
for(const article of document.querySelectorAll('[data-project]')) {
  const frame=article.querySelector('.frame');
  const canvas=document.createElement('canvas');
  canvas.className='project-art';canvas.setAttribute('aria-hidden','true');
  const c=canvas.getContext('2d');
  if(!c) continue;
  frame.append(canvas);
  const s={article,frame,canvas,c,img:frame.querySelector('img'),paint:render[article.dataset.project],near:-1,trail:[]};
  scenes.set(frame,s);observer.observe(frame);resize.observe(frame);
  function track(e) {
    if(motion.matches) return;
    const r=frame.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    s.p={x,y};
    if(s.paint===thermal) {
      s.trail.push({x,y,t:performance.now()/1000});
      if(s.trail.length>18) s.trail.shift();
    }
    frame.style.setProperty('--rx',(0.5-y/r.height)*4+'deg');
    frame.style.setProperty('--ry',(x/r.width-0.5)*5+'deg');
  }
  function clear() {
    s.p=null;frame.style.removeProperty('--rx');frame.style.removeProperty('--ry');
  }
  frame.addEventListener('pointermove',track);
  frame.addEventListener('pointerdown',track);
  for(const ev of ['pointerleave','pointercancel','pointerup']) frame.addEventListener(ev,clear);
  motion.addEventListener('change',()=>{clear();s.trail=[];schedule()});
}
document.addEventListener('visibilitychange',schedule);

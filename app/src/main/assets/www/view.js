import { BALL_R, LANE, PITCH, TAU, powered, spinAt } from './game.js';
import { MATERIAL, camera, project, pedestal, shaft, sphere, towerMesh, turn, wedge } from './geometry.js';
import { GLView } from './gl.js';
import { FlatView } from './flat.js';

const random = (a,b) => a+Math.random()*(b-a);
const clamp01 = x => Math.max(0,Math.min(1,x));
export class Board {
  constructor(canvas, effects, backdrop, getState) {
    this.canvas=canvas;this.effects=effects;this.backdrop=backdrop;this.getState=getState;
    this.fx=effects.getContext('2d');this.shards=[];this.drops=[];this.confetti=[];this.streaks=[];this.flameTick=0;
    this.makeView();
    this.resize();
    if (window.ResizeObserver) new ResizeObserver(()=>this.resize()).observe(backdrop);
    else window.addEventListener('resize',()=>this.resize());
  }
  makeView() {
    try {
      this.view=new GLView(this.canvas);
      this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.useFlat();this.load(this.getState());this.resize();},{once:true});
    } catch { this.useFlat(); }
  }
  useFlat() {
    const fallback=document.createElement('canvas');fallback.id=this.canvas.id;fallback.setAttribute('aria-hidden','true');
    this.canvas.replaceWith(fallback);this.canvas=fallback;this.view=new FlatView(this.canvas);this.cache=[];
  }
  resize() {
    const rect=this.backdrop.getBoundingClientRect();
    this.w=Math.max(1,rect.width);this.h=Math.max(1,rect.height);
    const dpr=Math.min(window.devicePixelRatio||1,this.view instanceof FlatView?1.4:2.5);
    for(const c of [this.canvas,this.effects]) { c.width=Math.round(this.w*dpr);c.height=Math.round(this.h*dpr); }
  }
  load(s) {
    const v=this.view;
    for(const mesh of this.cache||[])v.dispose(mesh);
    this.cache=[];
    const put=data=>{const m=v.upload(data);this.cache.push(m);return m;};
    const stage=s.stage, theme=stage.theme;
    this.parts=Array.from({length:stage.sides},(_,i)=>wedge(stage.shape,i));
    this.pieces=this.parts.map(part=>put(part.data));
    const tower=towerMesh(stage,this.parts);this.tower=put(tower.data);this.perFloor=tower.perFloor;
    this.pole=put(shaft(12,-stage.layers.length*PITCH-.1));
    this.finish=put(pedestal());this.ball=put(sphere());
    this.shards.length=this.drops.length=this.confetti.length=this.streaks.length=0;this.flameTick=0;
    const style=this.backdrop.style;
    style.setProperty('--accent',theme.accent);style.setProperty('--glow',theme.glow);
    for (const [i,color] of theme.sky.entries()) style.setProperty('--sky-'+i,color);
  }
  event(kind,index,t,s) {
    if(kind==='break') {
      const layer=s.stage.layers[index],angle=spinAt(s,t)+layer.angle;
      this.parts.forEach((part,slot)=>{
        const p=part.pivot, [x,z]=turn(p[0],p[2],angle), r=Math.hypot(x,z);
        const lateral=random(2.3,4.2), energetic=powered(s,t);
        const side=Math.abs(x)>.15?Math.sign(x):(slot%2?1:-1);
        this.shards.push({ t, slot, pivot:p, yaw:angle, mat:(layer.mask>>slot)&1, pos:[x,p[1]-index*PITCH,z],
          vx:x/r*lateral+side*random(.6,1.5),vz:z/r*random(.45,1.45),vy:random(4.0,7.0)+(energetic?1.1:0),
          tx:random(3.3,7.3)*(z<0?-1:1),ty:random(-2.6,2.6),tz:-side*random(2.7,6.8),life:random(.60,.86) });
      });
    } else if(kind==='bounce' || kind==='ignite' || kind==='lose') {
      const count=kind==='ignite'?36:kind==='lose'?14:7;
      for(let i=0;i<count;i++){
        const a=random(0,TAU),r=random(1.1,kind==='ignite'?5:2.7);
        this.drops.push({t,x:0,y:-index*PITCH+.07,z:LANE,vx:Math.sin(a)*r,vz:Math.cos(a)*r,vy:random(1.7,kind==='ignite'?7.8:4.4),life:random(.20,kind==='ignite'?.67:.38),fire:kind==='ignite'||powered(s,t)});
      }
    } else if(kind==='win') {
      for(let i=0;i<80;i++)this.confetti.push({t,x:random(.18,.82),vx:random(-.18,.18),y:random(.45,.53),vy:random(-1.05,-.35),spin:random(-10,10),c:['#ffdc32','#ff477e','#50dfb0','#6b71ed'][i%4]});
    }
  }
  render(s) {
    const v=this.view,cam=camera(this.w,this.h,s.camera),spin=spinAt(s),total=s.stage.layers.length;
    const fire=powered(s),time=s.time,ballY=-s.position*PITCH+BALL_R;
    v.begin(cam,s.stage.theme.paint);
    v.draw(this.pole,{yaw:spin*.5});
    if(total-s.next<40) v.draw(this.finish,{pos:[0,-total*PITCH,0],yaw:spin});
    const visibleFloors=this.view instanceof FlatView?27:36;
    v.draw(this.tower,{yaw:spin,start:s.next*this.perFloor,count:Math.min(total-s.next,visibleFloors)*this.perFloor});
    this.shards=this.shards.filter(p=>time-p.t<p.life);
    for(const p of this.shards){
      const a=Math.max(0,time-p.t), fade=1-.5*clamp01((a-p.life+.16)/.16);
      v.draw(this.pieces[p.slot],{pivot:p.pivot,pos:[p.pos[0]+p.vx*a,p.pos[1]+p.vy*a-10.9*a*a,p.pos[2]+p.vz*a],
        yaw:p.yaw+p.ty*a,pitch:p.tx*a,roll:p.tz*a,mat:p.mat,scale:[fade,fade,fade]});
    }
    const stretch=s.held?1.09:1-.07*(1-clamp01(Math.abs(s.position-s.next)*3));
    v.draw(this.ball,{pos:[0,ballY,LANE],scale:[1/stretch,stretch,1/stretch],mat:fire?MATERIAL.fire:MATERIAL.ball});
    if(v.end)v.end();
    this.drawFX(s,cam,ballY);
  }
  drawFX(s,cam,ballY) {
    const ctx=this.fx, time=s.time, ball=project(cam,0,ballY,LANE),rad=ball.k*BALL_R,fire=powered(s);
    ctx.setTransform(this.effects.width/this.w,0,0,this.effects.height/this.h,0,0);ctx.clearRect(0,0,this.w,this.h);
    const up=s.held?-1:1;
    const floor=project(cam,0,-s.next*PITCH+.04,LANE);
    const len=s.held?(fire?rad*4.9:rad*2.5):Math.min(Math.max(0,floor.y-ball.y),rad*4);
    if(len>rad*.8){
      ctx.save();ctx.beginPath();ctx.rect(0,0,this.w,this.h);ctx.arc(ball.x,ball.y,rad*.91,0,TAU,true);ctx.clip('evenodd');
      const g=ctx.createLinearGradient(0,ball.y,0,ball.y+up*len);
      g.addColorStop(0,fire?'#fffbc5':s.stage.theme.accent);g.addColorStop(.48,fire?'#ffd280':'#9ddbf67b');g.addColorStop(1,'#ffffff00');
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(ball.x-rad*.8,ball.y);
      ctx.quadraticCurveTo(ball.x-rad*.47,ball.y+up*len*.42,ball.x,ball.y+up*len);
      ctx.quadraticCurveTo(ball.x+rad*.47,ball.y+up*len*.42,ball.x+rad*.8,ball.y);ctx.fill();ctx.restore();
    }
    const since=time-s.ignition;
    if(fire || since<.44){
      const halo=ctx.createRadialGradient(ball.x,ball.y,rad*.48,ball.x,ball.y,rad*(since<.22?5.2:3.15));
      halo.addColorStop(0,'rgba(255,255,216,.86)');halo.addColorStop(.31,'rgba(255,208,51,.51)');halo.addColorStop(1,'rgba(255,103,8,0)');
      ctx.fillStyle=halo;ctx.fillRect(ball.x-rad*6,ball.y-rad*6,rad*12,rad*12);
      if(since>=0 && since<.42){
        ctx.strokeStyle='rgba(255,225,157,'+(1-since/.42)+')';ctx.lineWidth=rad*.25*(1-since/.42);
        ctx.beginPath();
        for(let i=0;i<8;i++){
          const angle=i*TAU/8+since*2, d=rad*(1.4+since*15), x=ball.x+Math.cos(angle)*d, y=ball.y+Math.sin(angle)*d*.66;
          if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        ctx.closePath();ctx.stroke();
      }
      if(fire && time-this.flameTick>.027){this.flameTick=time;for(let i=0;i<3;i++)this.streaks.push({t:time,x:random(-.23,.23),y:ballY,z:LANE,dx:random(-.7,.7),dy:random(2.1,4.8),life:random(.21,.43),w:random(.08,.22)});}
    }
    this.streaks=this.streaks.filter(p=>time-p.t<p.life);
    for(const q of this.streaks){
      const a=time-q.t,f=a/q.life,p=project(cam,q.x+q.dx*a,q.y+q.dy*a,q.z),r=p.k*q.w*(1-f*.55);
      ctx.globalAlpha=1-f;ctx.fillStyle=f<.45?'#fff19b':f<.72?'#ff9c2b':'#a17567';
      ctx.beginPath();ctx.ellipse(p.x,p.y,r,r*(1.45-f*.4),q.dx,0,TAU);ctx.fill();
    }
    this.drops=this.drops.filter(p=>time-p.t<p.life);
    for(const d of this.drops){
      const a=Math.max(0,time-d.t), p=project(cam,d.x+d.vx*a,d.y+d.vy*a-8*a*a,d.z+d.vz*a);
      const prev=project(cam,d.x+d.vx*Math.max(0,a-.036),d.y+d.vy*Math.max(0,a-.036)-8*Math.max(0,a-.036)**2,d.z+d.vz*Math.max(0,a-.036));
      ctx.globalAlpha=1-a/d.life;ctx.lineWidth=rad*(d.fire?.24:.18);ctx.strokeStyle=d.fire?'#fff3a0':s.stage.theme.accent;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(p.x,p.y);ctx.stroke();
    }
    ctx.globalAlpha=1;
    this.confetti=this.confetti.filter(p=>time-p.t<1.9);
    for(const p of this.confetti){const a=time-p.t;ctx.save();ctx.translate((p.x+p.vx*a)*this.w,(p.y+p.vy*a+.50*a*a)*this.h);ctx.rotate(a*p.spin);ctx.fillStyle=p.c;ctx.fillRect(-2,-4,4*Math.cos(a*p.spin*.6),7);ctx.restore();}
  }
}

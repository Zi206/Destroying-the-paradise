import { project, Z_EYE } from './geometry.js';
const z3 = [0,0,0], one = [1,1,1];
const rgb = (c, f) => 'rgb(' + c.map(x => Math.round(Math.min(255, x * f * 255))).join(',') + ')';
// CPU fallback shares all positions, material boundaries and camera parameters with WebGL.
export class FlatView {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.faces = []; }
  upload(data) { return { data, length: data.length / 7 }; }
  dispose() {}
  begin(cam, paint) {
    this.cam = cam; this.faces.length = 0; this.paint = paint;
    this.ctx.setTransform(this.canvas.width / cam.width,0,0,this.canvas.height / cam.height,0,0);
    this.ctx.clearRect(0,0,cam.width,cam.height);
  }
  draw(mesh,{pos=z3,pivot=z3,scale=one,yaw=0,pitch=0,roll=0,mat=-1,start=0,count=mesh.length-start}={}) {
    const cam=this.cam, a=mesh.data, cy=Math.cos(yaw), sy=Math.sin(yaw), cx=Math.cos(pitch), sx=Math.sin(pitch), cz=Math.cos(roll), sz=Math.sin(roll);
    function rotate(x,y,z) {
      const X=cy*x+sy*z,Z=cy*z-sy*x,Y=cx*y-sx*Z;
      return [cz*X-sz*Y,sz*X+cz*Y,sx*y+cx*Z];
    }
    for(let i=start*7, end=(start+count)*7; i<end; i+=21) {
      const ps=[], normal=rotate((a[i+3]+a[i+10]+a[i+17])/3,(a[i+4]+a[i+11]+a[i+18])/3,(a[i+5]+a[i+12]+a[i+19])/3);
      let depth=0, visible=true;
      for(let k=i;k<i+21;k+=7) {
        const v=rotate((a[k]-pivot[0])*scale[0],(a[k+1]-pivot[1])*scale[1],(a[k+2]-pivot[2])*scale[2]);
        const x=v[0]+pos[0], y=v[1]+pos[1], z=v[2]+pos[2];
        if(k===i && -x*normal[0]+(cam.eye-y)*normal[1]+(Z_EYE-z)*normal[2]<0){visible=false;break;}
        const p=project(cam,x,y,z); if(p.depth<0.3){visible=false;break;} ps.push(p);depth+=p.depth;
      }
      if(!visible || ps.every(p=>p.y>cam.height+2) || ps.every(p=>p.y < -2))continue;
      const [nx,ny,nz]=normal, key=Math.max(0,-.54*nx+.63*ny+.56*nz), face=.42+.48*key+.08*Math.max(0,nz);
      const m=mat<0?a[i+6]:mat+(a[i+6]>6.5?7:0);
      let color;
      if(m===0)color=rgb(this.paint,face);
      else if(m===1)color=rgb([.15,.14,.21],.63+.55*key);
      else if(m===2)color=rgb([.19,.20,.30],.70+.4*key);
      else if(m===3)color=rgb([.69,.86,1],.78+.35*key);
      else if(m===4)color=rgb([.30,.32,.42],.75+.25*key);
      else if(m===5)color=rgb(this.paint,.85+.15*key);
      else if(m===6)color=rgb([1,.66+.31*key,.24+.51*key],1);
      else if(m===7)color=rgb(this.paint.map(c=>.29+.71*c),.60+.37*key);
      else color=rgb([.42,.23,.29],.68+.32*key);
      this.faces.push({ps,depth,color});
    }
  }
  end() {
    const ctx=this.ctx;this.faces.sort((a,b)=>b.depth-a.depth);
    ctx.lineWidth=.5;
    for(const f of this.faces){const [a,b,c]=f.ps;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.stroke();}
  }
}

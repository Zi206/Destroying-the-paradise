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
      const [nx,ny,nz]=normal, key=Math.max(0,.63*nx+.73*ny+.26*nz), face=.78+.22*key+.038*nz, m=mat<0?a[i+6]:mat;
      let color;
      if(m===0)color=rgb(this.paint,face);
      else if(m===1)color=rgb([.179,.202,.205],.81+.17*key+.14*nz);
      else if(m===2){const f=Math.min(1,Math.max(0,(nx+.95)/1.50));color=rgb([.59+.41*f,.79+.21*f,.79+.20*f],1);}
      else if(m===3)color=rgb([.31,.98,1],.9+.1*key);
      else if(m===6)color=rgb([1,.66+.31*key,.24+.51*key],1);
      else color=rgb(m===4?[.95,.978,.98]:[.083,.102,.119],m===4?.89+.11*key:face);
      this.faces.push({ps,depth,color});
    }
  }
  end() {
    const ctx=this.ctx;this.faces.sort((a,b)=>b.depth-a.depth);
    ctx.lineWidth=.5;
    for(const f of this.faces){const [a,b,c]=f.ps;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.stroke();}
  }
}

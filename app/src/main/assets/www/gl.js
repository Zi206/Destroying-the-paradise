import { TILT, Z_EYE } from './geometry.js';

const vs = `
attribute vec3 point, normal; attribute float material;
uniform vec3 pos, pivot, scale, lens; uniform vec4 pose; uniform float tilt, replaceMat;
varying vec3 norm; varying float mat;
void main(){
  vec3 p=(point-pivot)*scale, n=normal/scale;
  float cy=pose.x, sy=pose.y, cx=pose.z, sx=pose.w, cz=cos(tilt), sz=sin(tilt);
  mat3 ry=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
  mat3 rx=mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx);
  mat3 rz=mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.);
  mat3 rot=rz*rx*ry; p=rot*p+pos; norm=rot*n; mat=replaceMat<0.?material:replaceMat;
  vec2 yz=p.yz-vec2(lens.z,${Z_EYE.toFixed(5)});
  float d=dot(yz,vec2(${(-Math.sin(TILT)).toFixed(8)},${(-Math.cos(TILT)).toFixed(8)}));
  float up=dot(yz,vec2(${Math.cos(TILT).toFixed(8)},${(-Math.sin(TILT)).toFixed(8)}));
  gl_Position=vec4(p.x*lens.x,up*lens.y,d*1.00401-.6012,d);
}`;
const fs = `
precision mediump float;
uniform vec3 paint; varying vec3 norm; varying float mat;
void main(){
  vec3 n=normalize(norm);
  float key=max(0.,dot(n,vec3(.63,.73,.26)));
  float face=.78+.22*key+.038*n.z;
  vec3 col;
  if(mat<.5) col=paint*face;
  else if(mat<1.5) col=vec3(.179,.202,.205)*(.81+.17*key+.14*n.z);
  else if(mat<2.5){
    float h=smoothstep(-.95,.56,n.x);
    col=mix(vec3(.59,.79,.79),vec3(1.,1.,.99),h);
    col+=vec3(.015)*max(0.,n.z);
  }else if(mat<3.5){
    float light=max(0.,dot(n,normalize(vec3(-.36,.60,.71))));
    float glint=pow(max(0.,dot(n,normalize(vec3(-.24,.43,.86)))),13.);
    col=mix(vec3(.12,.82,.84),vec3(.36,1.,1.),light)+glint*vec3(.05,.035,.035);
  }else if(mat<4.5) col=vec3(.95,.978,.98)*(.89+.11*key);
  else if(mat<5.5) col=vec3(.083,.102,.119)*face;
  else col=mix(vec3(1.,.38,.05),vec3(1.,1.,.88),max(0.,dot(n,normalize(vec3(-.3,.55,.79)))));
  gl_FragColor=vec4(col,1.);
}`;
const zero = [0, 0, 0], one = [1, 1, 1];
export class GLView {
  constructor(canvas) {
    this.canvas = canvas;
    const opts = { alpha: true, antialias: true, depth: true, powerPreference: 'high-performance', premultipliedAlpha: true };
    const gl = canvas.getContext('webgl', opts);
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader); gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.attr = ['point', 'normal', 'material'].map(name => gl.getAttribLocation(program, name));
    for (const a of this.attr) gl.enableVertexAttribArray(a);
    this.u = Object.fromEntries(['pos','pivot','scale','lens','pose','tilt','replaceMat','paint'].map(name => [name,gl.getUniformLocation(program,name)]));
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0);
  }
  upload(data) {
    const gl = this.gl, buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW); return { buf, length: data.length / 7 };
  }
  dispose(mesh) { if (mesh) this.gl.deleteBuffer(mesh.buf); }
  begin(cam, paint) {
    const gl=this.gl; gl.viewport(0,0,this.canvas.width,this.canvas.height); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(this.u.lens,2*cam.f/cam.width,2*cam.f/cam.height,cam.eye); gl.uniform3fv(this.u.paint,paint);
  }
  draw(mesh, { pos=zero, pivot=zero, scale=one, yaw=0, pitch=0, roll=0, mat=-1, start=0, count=mesh.length-start } = {}) {
    if (count <= 0) return;
    const gl=this.gl, u=this.u;
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
    gl.vertexAttribPointer(this.attr[0],3,gl.FLOAT,false,28,0); gl.vertexAttribPointer(this.attr[1],3,gl.FLOAT,false,28,12);
    gl.vertexAttribPointer(this.attr[2],1,gl.FLOAT,false,28,24);
    gl.uniform3fv(u.pos,pos); gl.uniform3fv(u.pivot,pivot); gl.uniform3fv(u.scale,scale);
    gl.uniform4f(u.pose,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));
    gl.uniform1f(u.tilt,roll); gl.uniform1f(u.replaceMat,mat); gl.drawArrays(gl.TRIANGLES,start,count);
  }
}

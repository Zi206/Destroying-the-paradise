import { TILT, Z_EYE } from './geometry.js';

const vs = `
attribute vec3 point, normal; attribute float material;
uniform vec3 pos, pivot, scale, lens; uniform vec4 pose; uniform float tilt, replaceMat;
varying vec3 norm; varying float mat; varying vec3 localPoint;
void main(){
  vec3 p=(point-pivot)*scale, n=normal/scale;
  float cy=pose.x, sy=pose.y, cx=pose.z, sx=pose.w, cz=cos(tilt), sz=sin(tilt);
  mat3 ry=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
  mat3 rx=mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx);
  mat3 rz=mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.);
  localPoint=point;
  mat3 rot=rz*rx*ry; p=rot*p+pos; norm=rot*n;
  mat=replaceMat<0.?material:(material>6.5?replaceMat+7.:replaceMat);
  vec2 yz=p.yz-vec2(lens.z,${Z_EYE.toFixed(5)});
  float d=dot(yz,vec2(${(-Math.sin(TILT)).toFixed(8)},${(-Math.cos(TILT)).toFixed(8)}));
  float up=dot(yz,vec2(${Math.cos(TILT).toFixed(8)},${(-Math.sin(TILT)).toFixed(8)}));
  gl_Position=vec4(p.x*lens.x,up*lens.y,d*1.00401-.6012,d);
}`;
const fs = `
precision mediump float;
uniform vec3 paint; varying vec3 norm; varying float mat; varying vec3 localPoint;
void main(){
  vec3 n=normalize(norm);
  float key=max(0.,dot(n,vec3(-.54,.63,.56)));
  float facing=max(0.,n.z);
  float shine=pow(max(0.,dot(n,vec3(-.38,.56,.735))),16.);
  vec3 col;
  if(mat<.5) col=paint*(.42+.48*key+.08*facing)+vec3(.14,.08,.10)*shine;
  else if(mat<1.5) col=vec3(.080,.081,.13)+vec3(.098,.075,.103)*key;
  else if(mat<2.5){
    float rim=pow(1.-facing,3.)*.28;
    float grooves=smoothstep(.45,.50,abs(fract(localPoint.y*.48)-.5));
    col=vec3(.12,.14,.23)+paint*(rim+.075*key+.17*grooves);
  }else if(mat<3.5){
    float rim=pow(1.-facing,2.5)*.27;
    col=mix(vec3(.45,.67,.89),vec3(.98,.98,1.),key)+paint*rim+vec3(.15)*shine;
  }else if(mat<4.5) col=vec3(.19,.22,.31)+paint*(.15*key+.10*facing);
  else if(mat<5.5) col=mix(paint,vec3(1.),.28)*(.76+.24*key);
  else if(mat<6.5) col=mix(vec3(1.,.38,.16),vec3(1.,1.,.88),key)+vec3(.11)*shine;
  else if(mat<7.5) col=mix(paint,vec3(1.),.29)*(.60+.37*key);
  else col=mix(vec3(.18,.13,.23),vec3(.52,.24,.32),key);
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
    this.u = {};
    for (const name of ['pos','pivot','scale','lens','pose','tilt','replaceMat','paint']) this.u[name]=gl.getUniformLocation(program,name);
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

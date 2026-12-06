import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,press,release,newRound,stageFor,sectorAt,isDark,spinAt,powered,ringFill,TAU,DEG,FALL,PITCH,SPIN} from '../app/src/main/assets/www/game.js';
import {wedge,towerMesh,camera,project} from '../app/src/main/assets/www/geometry.js';
const approx=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);
function run(level,wait=0,hz=60,duration=12){
  const s=newRound(level),ev=[];
  advance(s,wait);press(s);
  for(let i=0;i<Math.ceil(hz*duration)&&s.mode==='play';i++)advance(s,1/hz,(n,f,t)=>ev.push({n,f,t}));
  return {s,ev};
}
test('sustained fall breaks twelve floors per second while the tower turns sixty degrees',()=>{
  const {s,ev}=run(1);assert.equal(s.mode,'won');
  const hits=ev.filter(e=>e.n==='break').slice(1);
  for(let i=1;i<hits.length;i++){
    approx(hits[i].t-hits[i-1].t,1/12);
    approx((spinAt(s,hits[i].t)-spinAt(s,hits[i-1].t)+TAU)%TAU,5*DEG);
  }
  approx(SPIN*6,TAU);assert.equal(FALL,12);
});
test('the eight authored towers increase in height and use four silhouettes',()=>{
  const stages=Array.from({length:8},(_,i)=>stageFor(i+1));
  assert.deepEqual(stages.map(s=>s.layers.length),[31,34,39,42,46,49,54,57]);
  assert.equal(new Set(stages.map(s=>s.shape)).size,4);
  assert.ok(stages[0].layers.slice(0,6).every(l=>l.mask===0));
  assert.ok(stages.some(s=>s.direction===-1));
});
test('collisions use the sector rendered with a dark face or bevel',()=>{
  for(const level of [1,2,3,4,7,18,99]){
    const st=stageFor(level);const pcs=Array.from({length:st.sides},(_,j)=>wedge(st.shape,j));const m=towerMesh(st,pcs);
    for(const [i,layer] of st.layers.entries()){
      let offset=i*m.perFloor*7;
      for(const [j,p] of pcs.entries()){
        const angle=-(j+.5)*TAU/st.sides-layer.angle;
        assert.equal(sectorAt(st,i,angle),j);
        assert.equal(isDark(st,i,angle),m.data[offset+6]===1);
        assert.equal(m.data[offset+6*7+6],isDark(st,i,angle)?8:7);
        assert.equal(m.data[offset+1],Math.fround(-PITCH*i)||0);offset+=p.data.length;
      }
    }
  }
});
test('all layouts leave a safe sector, including the longer later stages',()=>{
  for(let i=1;i<=220;i++){const st=stageFor(i);assert.deepEqual(st,stageFor(i));assert.ok(st.layers.every(l=>l.mask>=0 && l.mask<(1<<st.sides)-1));}
});
test('a dark contact ends the run on that exact intact slab',()=>{
  const {s,ev}=run(1,1.5);const end=ev.find(e=>e.n==='lose');assert.equal(s.mode,'lost');assert.equal(s.next,6);
  assert.ok(isDark(s.stage,end.f,spinAt(s,end.t)));assert.ok(!ev.some(e=>e.n==='break'&&e.f===end.f));
  const pos=s.position;advance(s,.18);assert.notEqual(s.position,pos);assert.equal(s.next,6);press(s);assert.equal(s.mode,'lost');
});
test('letting go lands safely, and the tower keeps turning while the ball bounces',()=>{
  let s=newRound(1);press(s);advance(s,.68);release(s);let i=s.next;advance(s,1.2);
  assert.equal(s.next,i);assert.equal(s.mode,'play');assert.equal(s.movement,'bounce');const a=spinAt(s);advance(s,.25);approx((spinAt(s)-a+TAU)%TAU,15*DEG);
});
test('a release across the third tower’s staggered dark band creates a route through it',()=>{
  assert.equal(run(3,1.36).s.mode,'lost');
  const s=newRound(3);
  advance(s,1.36);press(s);advance(s,1.99);release(s);
  assert.equal(s.next,22);
  advance(s,.96);press(s);advance(s,1.72);
  assert.equal(s.mode,'won');assert.equal(s.next,s.stage.layers.length);
});
test('ignition is emitted once and protected impacts include actual black sectors',()=>{
  const {s,ev}=run(7);const ign=ev.filter(e=>e.n==='ignite');assert.equal(ign.length,1);assert.equal(ign[0].f,23);
  const guarded=ev.filter(e=>e.n==='break'&&e.t>ign[0].t&&isDark(s.stage,e.f,spinAt(s,e.t)));
  assert.ok(guarded.length>0);assert.equal(s.mode,'won');
});
test('protection expires at the collision time, including the exact five-second boundary',()=>{
  for(const hz of [24,30,60,90,120]){
    const {s,ev}=run(40,.5,hz);
    const on=ev.find(e=>e.n==='ignite'),fail=ev.find(e=>e.n==='lose');
    assert.ok(on&&fail);assert.equal(fail.f,83);approx(fail.t-on.t,5);
    assert.equal(powered(s,fail.t),false);
  }
});
test('15 to 144 Hz and a delayed frame agree on contact order, outcomes and cadence',()=>{
  for(const [stage,wait] of [[1,0],[1,1.5],[2,1.5],[3,0],[4,1.5],[40,.5]]){
    const base=run(stage,wait);const events=base.ev.filter(e=>e.n!=='bounce');
    for(const rate of [15,30,90,144]){
      const r=run(stage,wait,rate);const other=r.ev.filter(e=>e.n!=='bounce');
      assert.deepEqual(other.map(e=>[e.n,e.f]),events.map(e=>[e.n,e.f]));
      for(const [i,e] of other.entries())approx(e.t,events[i].t,3e-6);
    }
    const s=newRound(stage);advance(s,wait);press(s);advance(s,12);assert.equal(s.next,base.s.next);assert.equal(s.mode,base.s.mode);
  }
});
test('charge ring drains smoothly after release and resets with a fresh round',()=>{
  const s=newRound(1);press(s);advance(s,.93);release(s);const before=ringFill(s);assert.ok(before>0&&before<1);
  advance(s,1);assert.ok(ringFill(s)<before);assert.equal(ringFill(newRound(1)),0);
});
test('the camera keeps the next contact in the portrait play area as it follows depth',()=>{
  const c=camera(288,512,0),p=project(c,0,0,1.98);assert.ok(p.y/512>.41&&p.y/512<.47);
  const moved=project(camera(288,512,16),0,-16*PITCH,1.98);approx(moved.y,p.y);
  assert.ok(wedge('cog',0).data.length>wedge('kite',0).data.length);
});

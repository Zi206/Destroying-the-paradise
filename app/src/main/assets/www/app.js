import {newRound, advance, press, release, powered, ringFill} from './game.js';
import {Board} from './view.js';

const $=id=>document.getElementById(id);
const board=$('board'), progress=$('progress'), track=progress.querySelector('i'), sheet=$('sheet');
function read(key,fallback){try{const v=JSON.parse(localStorage.getItem('stack.'+key));return v==null?fallback:v;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem('stack.'+key,JSON.stringify(value));}catch{}}
let state=newRound(read('level',1)),sound=read('sound',true),buzz=read('buzz',true);
let audio,noise,active=null,keyHeld=false,paused=false,wiping=false,last=0,lockedUntil=0;
const gfx=new Board($('scene'),$('effects'),board,()=>state);
function wakeAudio(){
  if(!sound)return;
  try{
    if(!audio){audio=new AudioContext();noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.085),audio.sampleRate);const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**2;}
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function note(freq,end,duration,gain,delay=0){
  if(!sound||!audio||audio.state!=='running')return;
  const t=audio.currentTime+delay,osc=audio.createOscillator(),amp=audio.createGain();osc.type='sine';
  osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration);
  amp.gain.setValueAtTime(gain,t);amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(amp);amp.connect(audio.destination);osc.start(t);osc.stop(t+duration);
}
function impact(){
  if(!sound||!audio||audio.state!=='running')return;
  const t=audio.currentTime,src=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();src.buffer=noise;f.type='lowpass';f.frequency.value=1900;
  g.gain.value=.085;src.connect(f);f.connect(g);g.connect(audio.destination);src.start(t);
  note(190,69,.075,.095);
}
function vibrate(ms){if(buzz && navigator.vibrate)navigator.vibrate(ms);}
function callback(kind,index,at){
  gfx.event(kind,index,at,state);
  if(kind==='break'){impact();if(index%3===0)vibrate(5);}
  else if(kind==='ignite'){
    note(180,720,.22,.16);note(490,980,.18,.1,.09);vibrate([18,35,26]);$('announcement').textContent='蓄力完成';
  }else if(kind==='lose'||kind==='win'){
    lockedUntil=performance.now()+475;
    if(kind==='lose'){note(140,38,.25,.22);vibrate(55);}
    else{[392,494,587,784].forEach((f,i)=>note(f,f*1.01,.19,.12,.082*i));save('level',state.stage.level+1);}
    refreshMode();
  }
}
function refreshMode(){
  const mode=state.mode,over=mode==='lost'||mode==='won';
  $('menu').hidden=over;$('help').hidden=mode!=='ready';$('ready').hidden=mode!=='ready';
  $('result').hidden=!over;progress.hidden=over;
  if(over){
    $('result-title').textContent=mode==='lost'?'撞上黑块':'晶塔击穿';
    $('again').textContent=mode==='lost'?'再试一次':'下一座塔';
    $('announcement').textContent=$('result-title').textContent;
  }
  $('current').textContent=String(state.stage.level).padStart(2,'0');
  $('tower-name').textContent=state.stage.name;
  progress.setAttribute('aria-valuemax',state.stage.layers.length);
  board.dataset.mode=mode;board.dataset.shape=state.stage.shape;
}
function hud(){
  let n=state.next, length=state.stage.layers.length;
  if(progress.getAttribute('aria-valuenow')!==String(n)){progress.setAttribute('aria-valuenow',n);track.style.transform='scaleX('+(n/length)+')';}
  const fill=ringFill(state),visible=state.mode==='play' && fill>.002;
  $('ring').hidden=!visible;
  if(visible){$('arc').style.strokeDashoffset=String(100*(1-fill));$('ring').classList.toggle('hot',powered(state));}
}
function resetRound(level){
  state=newRound(level);active=null;keyHeld=false;gfx.load(state);refreshMode();hud();gfx.render(state);
}
function replay(){
  if(wiping||performance.now()<lockedUntil)return;
  const level=state.stage.level+(state.mode==='won'?1:0);wiping=true;active=null;keyHeld=false;
  $('wipe').classList.add('sweep');
  setTimeout(()=>resetRound(level),365);
  setTimeout(()=>{$('wipe').classList.remove('sweep');wiping=false;board.focus({preventScroll:true});},830);
}
function down(){
  if(paused||wiping)return;
  wakeAudio();
  if(state.mode==='lost'||state.mode==='won'){replay();return;}
  press(state);refreshMode();
}
board.addEventListener('pointerdown',e=>{
  if(e.target.closest('button,#sheet')||!e.isPrimary||e.button!==0||active!==null)return;
  e.preventDefault();active=e.pointerId;board.setPointerCapture(e.pointerId);down();
});
function up(e){if(e.pointerId===active){active=null;release(state);}}
board.addEventListener('pointerup',up);board.addEventListener('pointercancel',up);board.addEventListener('lostpointercapture',up);
$('again').onclick=replay;
function showSheet(help){
  if(wiping)return;
  paused=true;active=null;keyHeld=false;release(state);
  $('sheet-title').textContent=help?'玩法说明':'暂停与设置';$('instructions').hidden=!help;$('options').hidden=help;
  sheet.hidden=false;updateOptions();$('close-sheet').focus({preventScroll:true});
}
function closeSheet(){sheet.hidden=true;paused=false;last=0;board.focus({preventScroll:true});}
function updateOptions(){for(const [id,on] of [['sound',sound],['buzz',buzz]]){$(id).setAttribute('aria-pressed',String(on));$(id).querySelector('span').textContent=on?'已开启':'已关闭';}}
$('settings').onclick=()=>showSheet(false);$('help').onclick=()=>showSheet(true);$('close-sheet').onclick=closeSheet;
$('sound').onclick=()=>{sound=!sound;save('sound',sound);updateOptions();wakeAudio();note(420,560,.10,.12);};
$('buzz').onclick=()=>{buzz=!buzz;save('buzz',buzz);updateOptions();if(buzz)vibrate(22);};
sheet.addEventListener('pointerdown',e=>{if(e.target===sheet)closeSheet();});
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'){if(!sheet.hidden)closeSheet();else if(!wiping)showSheet(false);return;}
  if((e.target.closest && e.target.closest('button')) || !['Space','ArrowDown','Enter'].includes(e.code)||e.repeat||keyHeld)return;
  e.preventDefault();keyHeld=true;down();
});
window.addEventListener('keyup',e=>{if(['Space','ArrowDown','Enter'].includes(e.code)){keyHeld=false;release(state);}});
function suspend(){last=0;active=null;keyHeld=false;release(state);}
document.addEventListener('visibilitychange',suspend);window.addEventListener('blur',suspend);
window.stackPause=()=>{suspend();if(!document.hidden && !wiping && state.mode==='play')showSheet(false);};
window.stackBack=()=>{if(!sheet.hidden){closeSheet();return true;}if(state.mode==='play'&&!wiping){showSheet(false);return true;}return false;};
function frame(now){
  if(!document.hidden && !paused){
    if(last)advance(state,Math.min(.5,Math.max(0,(now-last)/1000)),callback);
    hud();gfx.render(state);
  }
  last=now;requestAnimationFrame(frame);
}
resetRound(state.stage.level);requestAnimationFrame(frame);

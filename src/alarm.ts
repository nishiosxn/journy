import type {ReminderTone as Tone} from './types';
let audio:AudioContext|undefined,repeat:number|undefined,active:Tone|undefined,level=80,voices=new Set<OscillatorNode>(),epoch=0;
// Keep the stored tone IDs compatible with existing family data.
type Note={hz:number;at:number;duration:number;kind:OscillatorType;strength:number};
const note=(hz:number,at:number,duration:number,kind:OscillatorType='triangle',strength=1):Note=>({hz,at,duration,kind,strength});
const patterns:Record<Tone,Note[]>={chime:[note(392,0,.32),note(523.25,.36,.32),note(440,.72,.36)],bell:[note(440,0,.42),note(554.37,0,.42,'sine',.42),note(440,.52,.42),note(554.37,.52,.42,'sine',.42)],soft:[note(349.23,0,.4),note(523.25,.45,.4),note(349.23,.9,.36)]};
const classic:Record<Tone,number[]>={chime:[659.25,783.99,880],bell:[880,660,880],soft:[440,554.37,659.25]};
const styleKey='journy-alarm-soft-v1';
export function gentleAlarm(){try{return localStorage.getItem(styleKey)==='on'}catch{return false}}
export function setGentleAlarm(on:boolean){try{localStorage.setItem(styleKey,on?'on':'off')}catch{}}
export const alarmPeriod=1700;
export const reminderAudioReady=()=>audio?.state==='running';
function context(){if(audio&&audio.state!=='closed')return audio;const C=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!C)return undefined;try{return audio=new C()}catch{return undefined}}
export async function unlockReminderAudio(){const c=context();if(!c)return false;try{if(c.state!=='running')await c.resume();return c.state==='running'}catch{return false}}
function pattern(sound:Tone,volume:number){const c=audio;if(!c||c.state!=='running'||volume<=0)return;const now=c.currentTime,soft=gentleAlarm(),notes=soft?classic[sound].map((hz,i)=>note(hz,i*.25,.23,sound==='bell'?'triangle':'sine')):patterns[sound];notes.forEach(n=>{const o=c.createOscillator(),g=c.createGain(),at=now+n.at,end=at+n.duration;o.type=n.kind;o.frequency.value=n.hz;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(Math.min(.27,volume/100*(soft?.16:.27))*n.strength,at+.035);g.gain.exponentialRampToValueAtTime(Math.max(.0001,volume/100*(soft?.018:.075)*n.strength),end-.05);g.gain.exponentialRampToValueAtTime(.0001,end);o.connect(g);g.connect(c.destination);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect()};o.start(at);o.stop(end)})}
function cancelNotes(){for(const o of voices){try{o.stop()}catch{}try{o.disconnect()}catch{}}voices.clear()}
export function stopReminderAlarm(){epoch++;active=undefined;if(repeat!==undefined)window.clearInterval(repeat);repeat=undefined;cancelNotes()}
export function startReminderAlarm(sound:Tone,volume:number,isCurrent:()=>boolean=()=>true){stopReminderAlarm();if(!isCurrent())return;active=sound;level=volume;const token=epoch;const play=()=>{if(token!==epoch||!active)return;if(!isCurrent()){stopReminderAlarm();return}pattern(active,level)};if(reminderAudioReady())play();else{void unlockReminderAudio().then(ok=>{if(ok)play()})}if(token===epoch&&isCurrent())repeat=window.setInterval(play,gentleAlarm()?2500:alarmPeriod)}
export async function previewReminderAlarm(sound:Tone,volume:number){if(active)return false;const token=epoch,ok=await unlockReminderAudio();if(ok&&token===epoch&&!active&&volume>0){cancelNotes();pattern(sound,volume);return true}return false}
export function armReminderAudio(){const arm=()=>{void unlockReminderAudio()};document.addEventListener('pointerdown',arm,{passive:true});document.addEventListener('keydown',arm,{passive:true})}

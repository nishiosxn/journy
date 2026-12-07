import type {Preferences} from './types';
type Tone=Exclude<NonNullable<Preferences['reminderSound']>,'voice'>;
let audio:AudioContext|undefined,repeat:number|undefined,active:Tone|undefined,level=80,voices=new Set<OscillatorNode>(),epoch=0;
const patterns:Record<Tone,number[]>={chime:[659.25,783.99,880],bell:[880,660,880],soft:[440,554.37,659.25]};
export const reminderAudioReady=()=>audio?.state==='running';
function context(){if(audio&&audio.state!=='closed')return audio;const C=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!C)return undefined;try{return audio=new C()}catch{return undefined}}
export async function unlockReminderAudio(){const c=context();if(!c)return false;try{if(c.state!=='running')await c.resume();return c.state==='running'}catch{return false}}
function pattern(sound:Tone,volume:number){const c=audio;if(!c||c.state!=='running'||volume<=0)return;const now=c.currentTime;patterns[sound].forEach((frequency,i)=>{const o=c.createOscillator(),g=c.createGain(),at=now+i*.25,end=at+.23;o.type=sound==='bell'?'triangle':'sine';o.frequency.value=frequency;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(Math.min(.16,volume/100*.16),at+.025);g.gain.exponentialRampToValueAtTime(.0001,end);o.connect(g);g.connect(c.destination);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect()};o.start(at);o.stop(end)})}
function cancelNotes(){for(const o of voices){try{o.stop()}catch{}try{o.disconnect()}catch{}}voices.clear()}
export function stopReminderAlarm(){epoch++;active=undefined;if(repeat!==undefined)window.clearInterval(repeat);repeat=undefined;cancelNotes()}
export function startReminderAlarm(sound:Tone,volume:number){stopReminderAlarm();active=sound;level=volume;const token=epoch;const play=()=>{if(token===epoch&&active)pattern(active,level)};if(reminderAudioReady())play();else{void unlockReminderAudio().then(ok=>{if(ok)play()})}repeat=window.setInterval(play,2500)}
export async function previewReminderAlarm(sound:Tone,volume:number){if(active)return false;const token=epoch,ok=await unlockReminderAudio();if(ok&&token===epoch&&!active){cancelNotes();pattern(sound,volume)}return ok}
export function armReminderAudio(){const arm=()=>{void unlockReminderAudio()};document.addEventListener('pointerdown',arm,{passive:true});document.addEventListener('keydown',arm,{passive:true})}

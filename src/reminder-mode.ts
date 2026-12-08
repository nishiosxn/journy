import type {ReminderSound,ReminderTone} from './types';
export type ReminderMode='voice'|'sound'|'combined';
export function reminderMode(sound?:ReminderSound):ReminderMode{return !sound||sound==='voice'?'voice':sound.startsWith('voice-')?'combined':'sound'}
export function reminderTone(sound?:ReminderSound):ReminderTone {const tone=sound?.replace(/^voice-/,'');return tone==='bell'||tone==='soft'?tone:'chime'}
export function encodeReminderSound(mode:ReminderMode,tone:ReminderTone):ReminderSound{return mode==='voice'?'voice':mode==='combined'?`voice-${tone}`:tone}

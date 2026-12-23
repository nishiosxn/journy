import type {PhotoCrop} from "../shared/photo-crop";
export type Category = 'Famille' | 'Santé' | 'Loisirs' | 'Autre';
export interface CalendarEvent { id: string; title: string; date: string; time: string; cat: Category; duration?: number; allDay?:boolean; author: string; authorId?:string; visitor?: string; location?:string; reminder: boolean; reminderLeads?:number[] }
export interface Birthday {id:string;name:string;date:string;lastName?:string;phone?:string}
export interface WeatherPlace {name:string;latitude:number;longitude:number}
export type ReminderTone='chime'|'bell'|'soft';
export type ReminderSound='voice'|ReminderTone|`voice-${ReminderTone}`;
export interface Preferences { seniorName?:string; seniorNameFromFamily?:boolean; messageInterval?:number; photoInterval?:number; voiceURI?:string; voiceRate?:number; albumEnabled?:boolean; scale: string; largeDefaultApplied?: boolean; tabletLayoutApplied?:boolean; theme: 'light'|'dark'|'high'; photos: boolean; voice: boolean; messages: boolean; visits: boolean; tomorrow: boolean; weather: boolean; read: boolean; palette: 'forest'|'sun'|'ocean'; tomorrowHour: number; automatic:boolean; reminderSound?:ReminderSound; leadTimes:number[]; quietEnabled:boolean; quietStart:string; quietEnd:string; volume:number; wallMode:boolean; weatherPlace:WeatherPlace|null }
export interface Memory { id?:string; title: string; names: string; art?: number; src?: string; crop?:PhotoCrop }
export interface FamilyMessage { id: string; text: string; author: string; authorId?:string; date: string }
export interface JournyData { birthdays?:Birthday[]; events: CalendarEvent[]; prefs: Preferences; messages: FamilyMessage[]; photos: Memory[]; members: {id?:string; name: string; role: string}[] }
export type Dispatch = (name: string, args: unknown[], event: unknown) => unknown;
export interface ReminderView {birthday?:boolean;event:CalendarEvent;lead:number;demo:boolean;quiet:boolean}
export interface TodayView {day:string;tomorrow:string;now:number;photoHtml:string;previewEvening:boolean;speechActive:boolean;speechKind:string;speechStatus:string}
export interface ViewSnapshot { viewScope?:number; cloudProfile?:{id:string;name:string};seniorOnly?:boolean;seniorCanAdd?:boolean;seniorCanEdit?:boolean;canEditSeniorProfile?:boolean;mode: 'senior'|'family'; page: string; content: string; addPreview?:string; overlay: string; editor?:Partial<CalendarEvent>; birthdayEditor?:Partial<Birthday>; editing?:boolean; status: string; dispatch: Dispatch; data:JournyData; week:{offset:number;selected:string}; today:TodayView; prefs:Preferences; reminder:ReminderView|null }

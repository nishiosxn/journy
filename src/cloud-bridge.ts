import type {JournyData} from "./types";
export type PrivateReminders={claimReminder:(key:string)=>Promise<boolean>;releaseReminder:(key:string)=>Promise<void>;acknowledge?: (key:string,at:number)=>Promise<void>};
type Bridge={read():JournyData;readLocal():JournyData;open(data:JournyData,stage:(d:JournyData)=>Promise<boolean>,role:string,reminders:PrivateReminders,profile?:{id:string;name:string},seniorOnly?:boolean,scope?:string):void;apply(data:JournyData):void;close(reason?:string):void;active():boolean;flush():Promise<boolean>};
let bridge:Bridge|null=null;
export function registerCloudBridge(b:Bridge){bridge=b}
export function cloudBridge(){if(!bridge)throw Error("Journy n’est pas encore prêt");return bridge}

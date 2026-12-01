import type {JournyData} from "./types";
type Bridge={read():JournyData;open(data:JournyData,stage:(d:JournyData)=>Promise<boolean>,role:string):void;apply(data:JournyData):void;close(reason?:string):void;active():boolean};
let bridge:Bridge|null=null;
export function registerCloudBridge(b:Bridge){bridge=b}
export function cloudBridge(){if(!bridge)throw Error("Journy n’est pas encore prêt");return bridge}

import type {Journal} from "./sync-core";
export const OFFLINE_PERMIT_MS=24*60*60*1000;
const ITERATIONS=600_000;
const enc=new TextEncoder(),dec=new TextDecoder();
export type Permit={subject:string;family:string;role:"owner"|"editor"|"reader";seniorOnly?:boolean;permissionVersion?:number;familyName?:string;calendarWrites?:boolean;seniorProfileWrites?:boolean;seniorAdd?:boolean;seniorEdit?:boolean;birthdayContactWrites?:boolean;issuedAt:number;expiresAt:number};
export type VaultData={journal?:Journal;permit?:Permit;permitInvalidated?:boolean;lastSeen?:number;reminders?:Record<string,number>;pendingAcknowledgments?:Record<string,number>};
export type Envelope={version:2;salt:Uint8Array;iv:Uint8Array;ciphertext:ArrayBuffer};
export const now=()=>Math.max(Date.now(),performance.timeOrigin+performance.now());
export const isEnvelope=(v:unknown):v is Envelope=>!!v&&typeof v==="object"&&(v as Envelope).version===2&&(v as Envelope).salt instanceof Uint8Array&&(v as Envelope).salt.length===16&&(v as Envelope).iv instanceof Uint8Array&&(v as Envelope).iv.length===12&&(v as Envelope).ciphertext instanceof ArrayBuffer;
export function checkSecret(secret:string){if(typeof secret!=="string"||secret.length<12||secret.length>256||!secret.trim())throw Error("VAULT_SECRET_LENGTH")}
export async function derive(secret:string,salt:Uint8Array){checkSecret(secret);const material=await crypto.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations:ITERATIONS,salt},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
const aad=(id:string)=>enc.encode("journy-private-v2:"+id);
export async function seal(id:string,key:CryptoKey,salt:Uint8Array,data:VaultData):Promise<Envelope>{const iv=crypto.getRandomValues(new Uint8Array(12));const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(id),tagLength:128},key,enc.encode(JSON.stringify(data)));return {version:2,salt,iv,ciphertext}}
export async function unseal(id:string,key:CryptoKey,e:Envelope):Promise<VaultData>{try{const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:e.iv,additionalData:aad(id),tagLength:128},key,e.ciphertext);const data=JSON.parse(dec.decode(plain));if(!data||typeof data!=="object"||Array.isArray(data))throw Error("Invalid vault");return data}catch{throw Error("VAULT_UNLOCK_FAILED")}}
export function permitValid(id:string,data:VaultData,clock=now()){const p=data.permit;return !data.permitInvalidated&&!!p&&p.subject+":"+p.family===id&&["owner","editor","reader"].includes(p.role)&&Number.isSafeInteger(p.issuedAt)&&Number.isSafeInteger(p.expiresAt)&&p.expiresAt-p.issuedAt===OFFLINE_PERMIT_MS&&Number.isFinite(clock)&&clock>=p.issuedAt-120000&&clock>=(data.lastSeen??p.issuedAt)-1000&&clock<p.expiresAt&&!!data.journal&&!data.journal.migration}

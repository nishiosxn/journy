// Separate storage keeps the original journal format and the old app compatible.
// Non-extractable device keys trust possession of this browser, not a stored password.
function open(){return new Promise<IDBDatabase>((ok,fail)=>{const r=indexedDB.open("journy-trusted-device",1);r.onupgradeneeded=()=>r.result.createObjectStore("keys");r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);r.onblocked=()=>fail(Error("Stockage bloqué"))})}
export async function rememberedKey(id:string):Promise<CryptoKey|undefined>{const db=await open();try{return await new Promise((ok,fail)=>{const r=db.transaction("keys").objectStore("keys").get(id);r.onsuccess=()=>ok(r.result as CryptoKey|undefined);r.onerror=()=>fail(r.error)})}finally{db.close()}}
export async function rememberKey(id:string,key:CryptoKey){const db=await open();try{await new Promise<void>((ok,fail)=>{const t=db.transaction("keys","readwrite");t.objectStore("keys").put(key,id);t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}}
export async function forgetKey(id:string){const db=await open();try{await new Promise<void>((ok,fail)=>{const t=db.transaction("keys","readwrite");t.objectStore("keys").delete(id);t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}}
const selected="journy-v11-trusted-space",stay="journy-v11-stay-signed-in";
export function staySignedIn(){try{return localStorage.getItem(stay)!=="0"}catch{return false}}
export function setStaySignedIn(value:boolean){try{localStorage.setItem(stay,value?"1":"0");if(!value)localStorage.removeItem(selected)}catch{}}
export function savedSpace(){try{return staySignedIn()?localStorage.getItem(selected)??"":""}catch{return ""}}
export function saveSpace(key:string){try{if(key&&staySignedIn())localStorage.setItem(selected,key);else localStorage.removeItem(selected)}catch{}}

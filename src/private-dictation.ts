// Explicit opt-in to on-device recognition. Unsupported browsers fail closed.
export function requireLocalDictation(recognition:object):boolean{
 try{if(!("processLocally" in recognition))return false;const r=recognition as {processLocally:boolean};r.processLocally=true;return r.processLocally===true}catch{return false}
}

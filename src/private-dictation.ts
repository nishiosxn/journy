// Explicit opt-in to on-device recognition. Unsupported browsers fail closed.
export function requireLocalDictation(recognition:object):boolean{
 try{if(!("processLocally" in recognition))return false;const r=recognition as {processLocally:boolean};r.processLocally=true;return r.processLocally===true}catch{return false}
}

export function prepareLocalDictation(constructor:object):Promise<boolean>|null{const api=constructor as {available?:(o:{langs:string[];processLocally:boolean})=>Promise<string>;install?:(o:{langs:string[]})=>Promise<boolean>};if(typeof api.available!=='function')return null;const langs=['fr-FR'];return (async()=>{try{const state=await api.available!({langs,processLocally:true});if(state==='available')return true;if((state==='downloadable'||state==='downloading')&&typeof api.install==='function')return await api.install({langs});return false}catch{return false}})()}

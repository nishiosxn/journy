// Explicit volatile storage. Only the exact keys requested by the auth provider
// are scrubbed from old local/session storage; no other Journy data is touched.
export function memoryTokenStorage(scrub:(key:string)=>void=()=>{}){
 const entries=new Map<string,string>();
 const clean=(key:string)=>{try{scrub(key)}catch{/* storage can be disabled */}};
 return {getItem:(key:string)=>{clean(key);return entries.get(key)??null},setItem:(key:string,value:string)=>{clean(key);entries.set(key,value)},removeItem:(key:string)=>{clean(key);entries.delete(key)}};
}

export function persistentTokenStorage(storage:()=>Storage,enabled:()=>boolean=()=>true){
 const memory=new Map<string,string>();
 return {getItem:(key:string)=>{try{if(enabled())return storage().getItem(key);storage().removeItem(key)}catch{}return memory.get(key)??null},setItem:(key:string,value:string)=>{memory.set(key,value);try{if(enabled())storage().setItem(key,value);else storage().removeItem(key)}catch{}},removeItem:(key:string)=>{memory.delete(key);try{storage().removeItem(key)}catch{}}};
}

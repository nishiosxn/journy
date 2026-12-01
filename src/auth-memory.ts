// Explicit volatile storage. Only the exact keys requested by the auth provider
// are scrubbed from old local/session storage; no other Journy data is touched.
export function memoryTokenStorage(scrub:(key:string)=>void=()=>{}){
 const entries=new Map<string,string>();
 const clean=(key:string)=>{try{scrub(key)}catch{/* storage can be disabled */}};
 return {getItem:(key:string)=>{clean(key);return entries.get(key)??null},setItem:(key:string,value:string)=>{clean(key);entries.set(key,value)},removeItem:(key:string)=>{clean(key);entries.delete(key)}};
}

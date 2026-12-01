// No authentication token is persisted by the V1.1 candidate.
export function memoryTokenStorage(){
 const entries=new Map<string,string>();
 return {getItem:(key:string)=>entries.get(key)??null,setItem:(key:string,value:string)=>{entries.set(key,value)},removeItem:(key:string)=>{entries.delete(key)}};
}

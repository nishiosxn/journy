// Only application data: plain objects, arrays and primitive values.
// Cryptographic keys and ciphertext must never pass through this helper.
export function cloneData<T>(value:T):T {
 if(typeof globalThis.structuredClone==="function")return globalThis.structuredClone(value);
 const seen=new WeakMap<object,object>();
 function copy(v:unknown):unknown {
  if(v===null||typeof v!=="object"){
   if(typeof v==="function"||typeof v==="symbol")throw new DOMException("Unsupported application data","DataCloneError");
   return v;
  }
  if(seen.has(v))return seen.get(v);
  const array=Array.isArray(v);
  const proto=Object.getPrototypeOf(v);
  if(!array&&proto!==Object.prototype&&proto!==null)throw new DOMException("Unsupported application data","DataCloneError");
  const out:object=array?new Array((v as unknown[]).length):{};
  seen.set(v,out);
  for(const k of Object.keys(v))Object.defineProperty(out,k,{value:copy((v as Record<string,unknown>)[k]),enumerable:true,writable:true,configurable:true});
  return out;
 }
 return copy(value) as T;
}

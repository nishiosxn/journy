// Journy journals and preferences contain only JSON data (plus optional undefined).
// Keep native structuredClone where available. Never use this for CryptoKeys or ciphertext.
export function cloneData<T>(value:T):T {
 if(typeof globalThis.structuredClone==="function")return globalThis.structuredClone(value);
 if(value===undefined)return value;
 return JSON.parse(JSON.stringify(value)) as T;
}

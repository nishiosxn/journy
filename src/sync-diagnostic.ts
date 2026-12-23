const codes=["ACCESS_DENIED","PERMISSION_CHANGED","AUTH_REQUIRED","JOURNAL_IN_USE","JOURNAL_LOCK_UNSUPPORTED","VAULT_UNLOCK_FAILED","VAULT_LEGACY_SECRET_REQUIRED","SESSION_CLOSED","MIGRATION_PENDING","SYNC_CURSOR_STALLED","RECORD_REFRESH_LIMIT","PHOTO_ACCESS_DENIED","PHOTO_SOURCE_MISSING","PHOTO_TRANSFER_FAILED","INVALID_IMAGE"];
const names=["TypeError","ReferenceError","NotSupportedError","SecurityError","InvalidStateError","DataCloneError","QuotaExceededError","OperationError","AbortError","NetworkError","UnknownError","NotFoundError","ConstraintError","TransactionInactiveError","DataError"];
export function diagnosticError(phase:string,error:unknown):string {
 const safePhase=["authorization","account","journal","permissions","sync","permit-storage","remote-check","journal-read","contact-refresh","photo-refresh","remote-pull","remote-fetch","remote-apply","photo-download","remote-save","journal-save","publish"].includes(phase)?phase:"unknown";
 const e=error instanceof Error?error:null;
 return safePhase+": "+(e&&codes.includes(e.message)?e.message:e&&names.includes(e.name)?e.name:"UNKNOWN");
}
export function diagnosticReport(version:string,build:string,failure:string):string {
 const probe=(fn:()=>boolean)=>{try{return fn()?"oui":"non"}catch{return "inaccessible"}};
 return ["Journy "+version,"Build: "+build,"Echec: "+(failure||"aucun enregistré"),"En ligne: "+probe(()=>navigator.onLine),"Contexte sécurisé: "+probe(()=>window.isSecureContext),"Web Crypto: "+probe(()=>!!crypto.subtle),"randomUUID: "+probe(()=>typeof crypto.randomUUID==="function"),"IndexedDB: "+probe(()=>!!indexedDB),"Web Locks: "+probe(()=>typeof navigator.locks?.request==="function"),"structuredClone: "+probe(()=>typeof globalThis.structuredClone==="function"),"AbortSignal.timeout: "+probe(()=>typeof AbortSignal.timeout==="function"),"Service Worker: "+probe(()=>!!navigator.serviceWorker?.controller),"Clipboard: "+probe(()=>typeof navigator.clipboard?.writeText==="function")].join("\n");
}

// Explicit optional fields: legacy birthdays are valid without any migration.
export function validLastName(x:unknown):x is string{return typeof x==='string'&&x.length<=40&&!/[\u0000-\u001f\u007f]/u.test(x)}
export function validPhone(x:unknown):x is string{return typeof x==='string'&&x.length<=32&&/^\+?[\d ().-]+$/.test(x)&&x.replace(/\D/g,'').length>=6&&x.replace(/\D/g,'').length<=20}
export function birthdayHasContacts(x:{lastName?:unknown;phone?:unknown}){return x.lastName!==undefined||x.phone!==undefined}
export function phoneHref(phone:string){return validPhone(phone)?'tel:'+phone.replace(/[^\d+]/g,''):undefined}

// Legacy clients must receive their original strict birthday shape, including on conflict.
export function birthdayForProtocol(payload:string|null,protocol?:number):string|null{
 if(payload===null||protocol===4)return payload;
 const p=JSON.parse(payload);
 const {lastName,phone,...legacy}=p;
 return birthdayHasContacts(p)?JSON.stringify(legacy):payload;
}
// Called only after revision and permission checks. Legacy updates cannot erase unknown fields.
export function preserveBirthdayContacts(payload:string|null,previous:string|null,protocol?:number):string|null{
 if(protocol===4||previous===null||payload===null)return payload;
 const old=JSON.parse(previous);
 if(!birthdayHasContacts(old))return payload;
 const next=JSON.parse(payload);
 return JSON.stringify({...next,...(old.lastName!==undefined?{lastName:old.lastName}:{}),...(old.phone!==undefined?{phone:old.phone}:{})});
}

// Only explicit per-field intent from V4 can alter a stored contact.
// A stale or projected cache may omit either field, so omission alone is never deletion.
export const birthdayContactFields=['lastName','phone'] as const;
export type BirthdayContactField=typeof birthdayContactFields[number];
export function changedBirthdayContacts(before:string|null,after:string|null):BirthdayContactField[]{
 if(after===null)return [];
 const b=before===null?{}:JSON.parse(before),a=JSON.parse(after);
 return birthdayContactFields.filter(k=>b[k]!==a[k]);
}
export function mergeBirthdayContactIntent(payload:string|null,previous:string|null,fields:readonly BirthdayContactField[]=[]):string|null{
 if(payload===null)return null;
 const next=JSON.parse(payload),old=previous===null?{}:JSON.parse(previous);
 const {lastName,phone,...base}=next;
 for(const k of birthdayContactFields){
  const value=fields.includes(k)?next[k]:old[k];
  if(value!==undefined)base[k]=value;
 }
 return JSON.stringify(base);
}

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

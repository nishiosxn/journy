// Explicit optional fields: legacy birthdays are valid without any migration.
export function validLastName(x:unknown):x is string{return typeof x==='string'&&x.length<=40&&!/[\u0000-\u001f\u007f]/u.test(x)}
export function validPhone(x:unknown):x is string{return typeof x==='string'&&x.length<=32&&/^\+?[\d ().-]+$/.test(x)&&x.replace(/\D/g,'').length>=6&&x.replace(/\D/g,'').length<=20}
export function birthdayHasContacts(x:{lastName?:unknown;phone?:unknown}){return x.lastName!==undefined||x.phone!==undefined}
export function phoneHref(phone:string){return validPhone(phone)?'tel:'+phone.replace(/[^\d+]/g,''):undefined}

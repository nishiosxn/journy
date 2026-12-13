// Ordinary birthday format for compatibility; the server protects this reserved ID.
export const SENIOR_BIRTHDAY_ID='senior-profile-birthday-v1';
export const isSeniorBirthday=(id:string|undefined)=>id===SENIOR_BIRTHDAY_ID;
export function seniorAge(date:string,today:string):number{
 const y=Number(today.slice(0,4)),b=Number(date.slice(0,4));
 const leap=y%4===0&&(y%100!==0||y%400===0);
 const md=date.slice(5)==='02-29'&&!leap?'02-28':date.slice(5);
 return y-b-(today.slice(5)<md?1:0);
}

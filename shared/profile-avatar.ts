// Private, bounded JPEG thumbnails only. No external URL, SVG or arbitrary MIME.
export const MAX_AVATAR_LENGTH=24000;
export function validAvatar(value:unknown):value is string{
 if(typeof value!=='string'||value.length>MAX_AVATAR_LENGTH||!/^data:image\/jpeg;base64,\/[9]j\/[A-Za-z0-9+/]*={0,2}$/.test(value))return false;
 try{const b=atob(value.slice(23));if(b.length<20||b.charCodeAt(0)!==255||b.charCodeAt(1)!==216||b.charCodeAt(b.length-2)!==255||b.charCodeAt(b.length-1)!==217)return false;const u=(i:number)=>b.charCodeAt(i),word=(i:number)=>u(i)*256+u(i+1);let i=2;while(i+4<b.length){if(u(i++)!==255)return false;while(i<b.length&&u(i)===255)i++;const marker=u(i++);if(marker===218||marker===217)return false;const len=word(i);if(len<2||i+len>b.length)return false;if(marker===192||marker===193||marker===194){if(len<8)return false;const h=word(i+3),w=word(i+5);return h>0&&w>0&&h<=256&&w<=256;}i+=len;}return false}catch{return false}
}
export type VisitPerson={subject:string;name:string;avatar?:string};

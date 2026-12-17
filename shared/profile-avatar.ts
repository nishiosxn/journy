// Private, bounded JPEG thumbnails only. No external URL, SVG or arbitrary MIME.
export const MAX_AVATAR_LENGTH=24000;
export function validAvatar(value:unknown):value is string{
 if(typeof value!=='string'||value.length>MAX_AVATAR_LENGTH||!/^data:image\/jpeg;base64,\/[9]j\/[A-Za-z0-9+/]*={0,2}$/.test(value))return false;
 try{const b=atob(value.slice(23));return b.length>=4&&b.charCodeAt(0)===255&&b.charCodeAt(1)===216&&b.charCodeAt(b.length-2)===255&&b.charCodeAt(b.length-1)===217}catch{return false}
}
export type VisitPerson={subject:string;name:string;avatar?:string};

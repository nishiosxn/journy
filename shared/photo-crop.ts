// Normalized, non-destructive framing; independent of the legacy image payload.
export type PhotoCrop={x:number;y:number;zoom:number};
export const DEFAULT_PHOTO_CROP:PhotoCrop={x:50,y:50,zoom:100};
export function validPhotoCrop(v:unknown):v is PhotoCrop{
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const a=v as Record<string,unknown>,n=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max;
 return Object.keys(a).length===3&&n(a.x,0,100)&&n(a.y,0,100)&&n(a.zoom,100,200);
}
export function samePhotoCrop(a?:PhotoCrop|null,b?:PhotoCrop|null){const x=a??DEFAULT_PHOTO_CROP,y=b??DEFAULT_PHOTO_CROP;return x.x===y.x&&x.y===y.y&&x.zoom===y.zoom}

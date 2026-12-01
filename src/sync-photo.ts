// Preserve the original local image. Cloud copy is compressed separately.
export async function compressSharedPhoto(src:string):Promise<Blob>{
 if(!/^data:image\/(jpeg|png|webp);base64,/.test(src))throw Error("Image non prise en charge");
 const img=new Image();img.src=src;await img.decode();
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");if(!ctx)throw Error("Compression indisponible");
 for(const max of [1600,1280,1024,800]){const r=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*r));canvas.height=Math.max(1,Math.round(img.naturalHeight*r));ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(const q of [.82,.72,.62]){const b=await new Promise<Blob|null>(ok=>canvas.toBlob(ok,"image/jpeg",q));if(b&&b.size<=500000)return b}}
 throw Error("Photo trop volumineuse après compression");
}

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
const dir='dist';fs.mkdirSync(path.join(dir,'icons'),{recursive:true});
// PNG rasterization, no third-party service or runtime image dependency.
const crc=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
const chunk=(type,data)=>{const t=Buffer.from(type),len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([len,t,data,sum]);};
const rounded=(x,y,l,t,r,b,rad)=>{const dx=Math.max(l+rad-x,0,x-r+rad),dy=Math.max(t+rad-y,0,y-b+rad);return dx*dx+dy*dy<=rad*rad&&x>=l&&x<=r&&y>=t&&y<=b;};
function png(size,mask=false){const raw=Buffer.alloc(size*(size*4+1));for(let j=0;j<size;j++)for(let i=0;i<size;i++){let x=(i+.5)*512/size,y=(j+.5)*512/size;let a=mask||rounded(x,y,0,0,512,512,112)?255:0;let color=[36,92,75,a];const edge=rounded(x,y,124,136,388,388,46)&&!rounded(x,y,144,156,368,368,26);const line=x>=134&&x<=378&&Math.abs(y-207)<=10;const tabs=(Math.abs(x-198)<=10||Math.abs(x-314)<=10)&&y>=124&&y<=168;let hx=(x-256)/66,hy=(282-y)/66;const heart=(hx*hx+hy*hy-1)**3-hx*hx*hy**3<=0&&y>=225&&y<=345;if(edge||line||tabs||heart)color=[245,244,240,255];const o=j*(size*4+1)+1+i*4;raw.set(color,o);}const ih=Buffer.alloc(13);ih.writeUInt32BE(size,0);ih.writeUInt32BE(size,4);ih[8]=8;ih[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
for(const [name,size,mask] of [['icon-192.png',192,false],['icon-512.png',512,false],['maskable-512.png',512,true],['apple-touch-icon.png',180,true]])fs.writeFileSync(path.join(dir,'icons',name),png(size,mask));
function files(d,p=''){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(d,e.name),p+e.name+'/'):[p+e.name]);}
const list=files(dir).filter(p=>p!=='sw.js'&&!p.startsWith('natural-voice/')&&!p.startsWith('piper/')&&!p.startsWith('pocket/')).sort();const hash=createHash('sha256');for(const f of list)hash.update(f).update(fs.readFileSync(path.join(dir,f)));const version=hash.update(fs.readFileSync('scripts/sw-template.js')).digest('hex').slice(0,20);
const template=fs.readFileSync('scripts/sw-template.js','utf8');fs.writeFileSync(path.join(dir,'sw.js'),template.replace('__CACHE_VERSION__',version).replace('__PRECACHE_FILES__',JSON.stringify(list)));
console.log('PWA shell',version,list.length,'files');

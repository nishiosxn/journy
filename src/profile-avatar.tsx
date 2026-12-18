import * as React from 'react';
import {MAX_AVATAR_LENGTH,validAvatar,type VisitPerson} from '../shared/profile-avatar';
export function Avatar({person}:{person:VisitPerson}){return <span className="profile-avatar" aria-hidden="true">{validAvatar(person.avatar)?<img src={person.avatar} alt="" draggable={false}/>:person.name.trim().slice(0,1).toUpperCase()||'?'}</span>}
export async function thumbnail(file:File){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('Choisissez une image JPEG, PNG ou WebP de moins de 12 Mo.');
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error('Image trop grande.');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Image indisponible.');
 const side=Math.min(img.naturalWidth,img.naturalHeight);
 for(const size of [192,144,96]){canvas.width=canvas.height=size;ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);for(const q of [.8,.6,.4]){const data=canvas.toDataURL('image/jpeg',q);if(data.length<=MAX_AVATAR_LENGTH&&validAvatar(data))return data}}
 throw Error('Impossible de compresser cette image.');
 }finally{URL.revokeObjectURL(url)}
}
export function VisitChooser({people,onChoose,onBack,initialNames=[]}:{people:VisitPerson[]|undefined;onChoose:(p:VisitPerson[])=>void;onBack:()=>void;initialNames?:string[]}){
 const [selected,setSelected]=React.useState<string[]>(()=>people?.filter(p=>initialNames.includes(p.name)&&people.filter(x=>x.name===p.name).length===1).map(p=>p.subject)??[]),[page,setPage]=React.useState(0),per=6,last=Math.max(0,Math.ceil((people?.length||0)/per)-1);
 const chosen=(people||[]).filter(p=>selected.includes(p.subject));
 return <div className="visit-chooser"><h3>Qui vient vous voir ?</h3>{people===undefined?<p>Chargement des proches…</p>:people.length===0?<p>Aucun proche disponible. Vous pouvez écrire son nom dans le rendez-vous.</p>:<div className="visit-people">{people.slice(Math.min(page,last)*per,(Math.min(page,last)+1)*per).map(p=><button type="button" className="visit-person" key={p.subject} aria-pressed={selected.includes(p.subject)} onClick={()=>setSelected(old=>old.includes(p.subject)?old.filter(x=>x!==p.subject):[...old,p.subject])}><span className="visit-avatar-wrap"><Avatar person={p}/>{selected.includes(p.subject)&&<span className="visit-check" aria-hidden="true">✓</span>}</span><span>{p.name}</span></button>)}</div>}{last>0&&<div className="visit-pager"><button type="button" disabled={page===0} onClick={()=>setPage(x=>x-1)}>Précédent</button><span>{Math.min(page,last)+1}/{last+1}</span><button type="button" disabled={page>=last} onClick={()=>setPage(x=>x+1)}>Suivant</button></div>}<div className="editor-actions"><button type="button" onClick={onBack}>Retour au rendez-vous</button><button type="button" className="primary" disabled={!chosen.length} onClick={()=>onChoose(chosen)}>Valider la sélection ({chosen.length})</button></div></div>
}

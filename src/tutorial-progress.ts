export type TutorialScope={key:string;write:boolean;auto:boolean};
export type TutorialProgress={status:'new'|'running'|'dismissed'|'complete';step:string;seen:string[]};
export const tutorialKey=(family:string,subject:string)=>'journy-family-tutorial-v1:'+encodeURIComponent(family)+':'+encodeURIComponent(subject);
export function readTutorial(key:string):TutorialProgress{
 const initial:TutorialProgress={status:'new',step:'',seen:[]};
 try{const x=JSON.parse(localStorage.getItem(key)||'null');if(!x||!['new','running','dismissed','complete'].includes(x.status)||typeof x.step!=='string'||!Array.isArray(x.seen)||!x.seen.every((s:unknown)=>typeof s==='string'))return initial;return {status:x.status,step:x.step,seen:x.seen.slice(0,20)}}catch{return initial}
}
export function saveTutorial(key:string,p:TutorialProgress){try{localStorage.setItem(key,JSON.stringify(p));return true}catch{return false}}

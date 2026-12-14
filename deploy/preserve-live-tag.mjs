import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {sha,liveRevision} from './release-guard.mjs';

export function preserveLiveTag(candidate,cwd=process.cwd()){
 sha(candidate);
 const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const remote=ref=>git('ls-remote','origin',ref).split(/\s+/)[0]||'';
 const ref='refs/tags/backup/live-'+candidate;
 // A candidate must still be checked out and be the current main. Never retag.
 if(git('rev-parse','HEAD')!==candidate||remote('refs/heads/main')!==candidate)throw Error('MAIN_MOVED');
 const existing=remote(ref);
 if(existing&&existing!==candidate)throw Error('BACKUP_TAG_MISMATCH');
 if(!existing){
  // Push a commit directly to a new lightweight tag. No force and no local tag mutation.
  git('push','origin',candidate+':'+ref);
 }
 if(remote(ref)!==candidate)throw Error('BACKUP_TAG_NOT_VERIFIED');
 return ref;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const candidate=sha(process.argv[2]);
  if(await liveRevision()!==candidate)throw Error('PUBLIC_RELEASE_MISMATCH');
  preserveLiveTag(candidate);
  console.log('PASS verified live candidate backed up before next promotion');
 }catch{console.error('Live-tag preservation failed. Public deployment may already be live; do not promote another release until its exact tag is verified.');process.exitCode=1}
}

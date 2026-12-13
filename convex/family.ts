import {componentsGeneric} from "convex/server";
import {query,mutation,internalQuery,internalMutation} from "./typed";
import {getAuthUserId} from "@convex-dev/auth/server";
import {v} from "convex/values";
import {makeFunctionReference} from "convex/server";
import {kind} from "./schema";
import {consumeBudget} from "./easy_budget";
import {validRecord,sharedPrefs as allowedSharedPrefs} from "../shared/sync-validation";
import {allowCalendarRecord} from "../shared/event-span";
import {inviteFor,familyCapacity,MAX_INVITES_DAY,allowShortInvitationAttempt,isShortInvitation,normalizeInvitation} from "./admission";
declare const process:{env:Record<string,string|undefined>};
const orphanTtl=()=>process.env.JOURNY_LOCAL_TEST==="true"&&process.env.JOURNY_ORPHAN_TEST==="true"?5000:24*60*60*1000;
const safe=(s:string)=>/^[a-zA-Z0-9_-]{1,100}$/.test(s);
const digest=(s:string)=>/^[a-f0-9]{64}$/.test(s);
async function subject(ctx:any){const user=await getAuthUserId(ctx);if(!user)throw Error("AUTH_REQUIRED");return String(user);}
async function access(ctx:any,family:any,write=false,owner=false){const who=await subject(ctx);const a=await ctx.db.query("access").withIndex("by_family_subject",(q:any)=>q.eq("family",family).eq("subject",who)).unique();if(!a||(write&&a.role==="reader")||(owner&&a.role!=="owner"))throw Error("ACCESS_DENIED");return a;}
export const canCreateFamily=query({args:{},handler:async ctx=>{const u=await getAuthUserId(ctx);if(!u)return false;const user=await ctx.db.get(u as any);return (user as any)?.ownerGrant===true&&(await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",String(u))).take(1)).length===0;}});
export const myFamilies=query({args:{},handler:async ctx=>{const who=await subject(ctx);const rows=await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",who)).take(20);return Promise.all(rows.map(async a=>({id:a.family,name:(await ctx.db.get(a.family))?.name,role:a.role,subject:who,...(a.seniorOnly?{seniorOnly:true}:{})})));}});
export const myAccess=query({args:{},handler:async ctx=>{const u=await getAuthUserId(ctx);if(!u)return null;const who=String(u),rows=await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",who)).collect();return {subject:who,families:await Promise.all(rows.map(async a=>({id:a.family,name:(await ctx.db.get(a.family))?.name,role:a.role,subject:who,...(a.seniorOnly?{seniorOnly:true}:{})})))}}});
export const accessState=query({args:{family:v.id("families")},handler:async(ctx,a)=>{const u=await getAuthUserId(ctx);if(!u)return null;const member=await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",a.family).eq("subject",String(u))).unique();if(!member)return null;const f=await ctx.db.get(a.family);return f?{role:member.role,revision:f.revision,...(member.seniorOnly?{seniorOnly:true}:{})}:null;}});
// Use a mutation for a fresh server timestamp instead of a potentially cached query.
export const offlinePermit=mutation({args:{family:v.id("families")},handler:async(ctx,a)=>{const m=await access(ctx,a.family);const issuedAt=Date.now();return {subject:m.subject,family:a.family,role:m.role,issuedAt,expiresAt:issuedAt+24*60*60*1000,...(m.seniorOnly?{seniorOnly:true}:{})};}});
export const create=mutation({args:{name:v.string()},handler:async(ctx,{name})=>{const who=await subject(ctx);if(!name.trim()||name.length>80)throw Error("INVALID_NAME");const user=await ctx.db.get(who as any);if(!(user as any)?.ownerGrant)throw Error("OWNER_GRANT_REQUIRED");const existing=await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",who)).take(1);if(existing.length)throw Error("ALREADY_MEMBER");const family=await ctx.db.insert("families",{name:name.trim(),revision:0,createdBy:who});await ctx.db.insert("access",{family,subject:who,role:"owner"});await ctx.db.patch(who as any,{ownerGrant:false});return family;}});
export const invite=mutation({args:{family:v.id("families"),digest:v.string(),role:v.union(v.literal("editor"),v.literal("reader"))},handler:async(ctx,a)=>{await access(ctx,a.family,true,true);if(!digest(a.digest))throw Error("INVALID_INVITE");await familyCapacity(ctx,a.family);const recent=await ctx.db.query("invitations").withIndex("by_family",q=>q.eq("family",a.family).gt("_creationTime",Date.now()-86400000)).take(MAX_INVITES_DAY);if(recent.length>=MAX_INVITES_DAY)throw Error("INVITE_RATE_LIMIT");if(await ctx.db.query("invitations").withIndex("by_digest",q=>q.eq("digest",a.digest)).unique())throw Error("DUPLICATE_INVITE");await ctx.db.insert("invitations",{...a,expires:Date.now()+86400000,used:false});}});
export const join=mutation({args:{code:v.string()},handler:async(ctx,a)=>{const who=await subject(ctx);const code=normalizeInvitation(a.code),short=isShortInvitation(code);if(short&&!await allowShortInvitationAttempt(ctx,code))return null;let i:Awaited<ReturnType<typeof inviteFor>>;try{i=await inviteFor(ctx,code)}catch(e){if(short&&e instanceof Error&&e.message.includes('INVITATION_REQUIRED'))return null;throw e;}const existing=await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",i.family).eq("subject",who)).unique();if(existing)throw Error("ALREADY_MEMBER");await familyCapacity(ctx,i.family);if((await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",who)).take(4)).length>=4)throw Error("MEMBERSHIP_LIMIT");await ctx.db.insert("access",{family:i.family,subject:who,role:i.role});await ctx.db.patch(i._id,{used:true});return i.family;}});
export const revoke=mutation({args:{family:v.id("families"),subject:v.string()},handler:async(ctx,a)=>{await access(ctx,a.family,true,true);const x=await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",a.family).eq("subject",a.subject)).unique();if(x&&x.role!=="owner")await ctx.db.delete(x._id);}});
export const members=query({args:{family:v.id("families")},handler:async(ctx,a)=>{await access(ctx,a.family,true,true);return (await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",a.family)).take(100)).map(x=>({subject:x.subject,role:x.role}));}});
export const head=query({args:{family:v.id("families")},handler:async(ctx,a)=>{await access(ctx,a.family);return (await ctx.db.get(a.family))!.revision;}});
export const changes=query({args:{family:v.id("families"),after:v.number()},handler:async(ctx,a)=>{await access(ctx,a.family);if(!Number.isSafeInteger(a.after)||a.after<0)throw Error("INVALID_CURSOR");return (await ctx.db.query("records").withIndex("by_revision",q=>q.eq("family",a.family).gt("revision",a.after)).order("asc").take(100)).map(({kind,key,payload,revision})=>({kind,key,payload,revision}));}});
const sharedPrefs=new Set<string>(allowedSharedPrefs);
const change=v.object({kind,key:v.string(),base:v.number(),payload:v.union(v.string(),v.null())});
export const commit=mutation({args:{family:v.id("families"),operation:v.string(),changes:v.array(change),initialize:v.optional(v.boolean())},handler:async(ctx,a)=>{const member=await access(ctx,a.family,true);if(!safe(a.operation)||!a.changes.length||a.changes.length>(a.initialize?300:50)||a.changes.reduce((n,c)=>n+(c.payload?.length??0),0)>500000)throw Error("INVALID_BATCH");const receipt=await ctx.db.query("receipts").withIndex("by_operation",q=>q.eq("family",a.family).eq("subject",member.subject).eq("operation",a.operation)).unique();if(receipt)return {ok:true,revision:receipt.revision,replayed:true};
const family=(await ctx.db.get(a.family))!;if(a.initialize&&(member.role!=="owner"||family.revision!==0))throw Error("MIGRATION_REQUIRES_EMPTY_FAMILY");let rev=family.revision;const seen=new Set<string>(),previous:any[]=[];for(const c of a.changes){const k=c.kind+":"+c.key;if(seen.has(k)||!safe(c.key)||!Number.isSafeInteger(c.base)||c.base<0)throw Error("INVALID_RECORD");seen.add(k);if((c.kind==="member"||(c.kind==="pref"&&c.key==="seniorName"))&&member.role!=="owner")throw Error("OWNER_REQUIRED");if(c.kind==="pref"&&!sharedPrefs.has(c.key))throw Error("LOCAL_PREF");if(!validRecord(c.kind,c.key,c.payload))throw Error("INVALID_PAYLOAD");if(c.kind==="event"&&c.payload!==null&&!allowCalendarRecord(JSON.parse(c.payload),process.env.JOURNY_LOCAL_TEST==="true"||process.env.JOURNY_EXTENDED_CALENDAR==="true"))throw Error("EXTENDED_CALENDAR_NOT_ENABLED");if(c.kind==="photo"&&c.payload!==null&&JSON.parse(c.payload).hasImage){const photo=await ctx.db.query("images").withIndex("by_photo",q=>q.eq("family",a.family).eq("key",c.key)).unique();if(!photo)throw Error("PHOTO_NOT_UPLOADED");const existingPhoto=await ctx.db.query("records").withIndex("by_record",q=>q.eq("family",a.family).eq("kind","photo").eq("key",c.key)).unique();if(!existingPhoto?.payload&&photo.subject!==member.subject)throw Error("PHOTO_UPLOAD_OWNER_REQUIRED");}const old=await ctx.db.query("records").withIndex("by_record",q=>q.eq("family",a.family).eq("kind",c.kind).eq("key",c.key)).unique();if((old?.revision??0)!==c.base)return {ok:false,conflict:{kind:c.kind,key:c.key,revision:old?.revision??0,payload:old?.payload??null}};previous.push(old);}
for(let i=0;i<a.changes.length;i++){const c=a.changes[i],old=previous[i];rev++;const row={family:a.family,kind:c.kind,key:c.key,payload:c.payload,revision:rev};if(old)await ctx.db.patch(old._id,row);else await ctx.db.insert("records",row);if(c.kind==="photo"&&(c.payload===null||!JSON.parse(c.payload).hasImage)){const img=await ctx.db.query("images").withIndex("by_photo",q=>q.eq("family",a.family).eq("key",c.key)).unique();if(img){await ctx.storage.delete(img.storage);await ctx.db.delete(img._id);await ctx.db.patch(a.family,{photoBytes:Math.max(0,((await ctx.db.get(a.family))?.photoBytes??0)-img.bytes)});}}}
await ctx.db.patch(a.family,{revision:rev});await ctx.db.insert("receipts",{family:a.family,subject:member.subject,operation:a.operation,revision:rev});return {ok:true,revision:rev,replayed:false};}});
export const authorizePhoto=internalQuery({args:{family:v.id("families"),key:v.string(),write:v.boolean()},handler:async(ctx,a)=>{const member=await access(ctx,a.family,a.write);if(!safe(a.key))throw Error("INVALID_KEY");const image=await ctx.db.query("images").withIndex("by_photo",q=>q.eq("family",a.family).eq("key",a.key)).unique();const record=await ctx.db.query("records").withIndex("by_record",q=>q.eq("family",a.family).eq("kind","photo").eq("key",a.key)).unique();if(!a.write&&(!record?.payload||!JSON.parse(record.payload).hasImage))return {storage:null};if(a.write&&image&&!record?.payload&&image.subject!==member.subject)throw Error("PHOTO_UPLOAD_OWNER_REQUIRED");return {storage:image?.storage??null};}});
export const bindPhoto=internalMutation({args:{family:v.id("families"),key:v.string(),storage:v.id("_storage"),bytes:v.number()},handler:async(ctx,a)=>{const m=await access(ctx,a.family,true);if(!safe(a.key)||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>500000)throw Error("INVALID_IMAGE");const old=await ctx.db.query("images").withIndex("by_photo",q=>q.eq("family",a.family).eq("key",a.key)).unique();if(old){const record=await ctx.db.query("records").withIndex("by_record",q=>q.eq("family",a.family).eq("kind","photo").eq("key",a.key)).unique();if(!record?.payload&&old.subject!==m.subject)throw Error("PHOTO_UPLOAD_OWNER_REQUIRED");if(old.storage!==a.storage)await ctx.storage.delete(a.storage);return old.storage;}const f=(await ctx.db.get(a.family))!;if((f.photoBytes??0)+a.bytes>500_000_000)throw Error("PHOTO_QUOTA");const image=await ctx.db.insert("images",{...a,subject:m.subject});await ctx.scheduler.runAfter(orphanTtl(),makeFunctionReference<"mutation">("family:expireUpload"),{image});await ctx.db.patch(a.family,{photoBytes:(f.photoBytes??0)+a.bytes});return a.storage;}});

export const photoUsage=query({args:{family:v.id("families")},handler:async(ctx,a)=>{await access(ctx,a.family,true,true);return (await ctx.db.get(a.family))?.photoBytes??0;}});
export const expireUpload=internalMutation({args:{image:v.id("images")},handler:async(ctx,{image})=>{const row=await ctx.db.get(image);if(!row)return;const record=await ctx.db.query("records").withIndex("by_record",q=>q.eq("family",row.family).eq("kind","photo").eq("key",row.key)).unique();if(record?.payload&&JSON.parse(record.payload).hasImage)return;if(Date.now()-row._creationTime<orphanTtl()-1000)return;const f=await ctx.db.get(row.family);await ctx.storage.delete(row.storage);await ctx.db.delete(image);if(f)await ctx.db.patch(row.family,{photoBytes:Math.max(0,(f.photoBytes??0)-row.bytes)});}});

// Additive two-step flow. A family code only permits a request, never read access.
const familyCodePattern=/^[A-Za-z0-9]{8}$/;
async function easyDigest(code:string){
 if(!familyCodePattern.test(code))throw Error("INVALID_FAMILY_CODE");
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code.toLowerCase()));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
export const myAccount=query({args:{},handler:async ctx=>{
 const u=await getAuthUserId(ctx);if(!u)return null;return {displayName:(await ctx.db.get(u as any) as any)?.displayName??"",username:await ctx.runQuery((componentsGeneric() as any).authUsername.public.getUsername,{userId:u})};
}});
export const setMyDisplayName=mutation({args:{name:v.string()},handler:async(ctx,{name})=>{
 const who=await subject(ctx);name=name.trim();if(name.length<3||name.length>60)throw Error("INVALID_NAME");
 await ctx.db.patch(who as any,{displayName:name});
}});
export const canCreateSpace=query({args:{},handler:async ctx=>{
 const u=await getAuthUserId(ctx);if(!u)return false;
 const rows=await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",String(u))).take(4);
 return rows.length<4&&(await ctx.db.query("families").take(12)).length<12;
}});
export const createSpace=mutation({args:{name:v.string(),code:v.string()},handler:async(ctx,{name,code})=>{
 const who=await subject(ctx);name=name.trim();if(!name||name.length>80)throw Error("INVALID_NAME");const d=await easyDigest(code);
 if((await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",who)).take(4)).length>=4||(await ctx.db.query("families").take(12)).length>=12)throw Error("FAMILY_LIMIT");
 if(await ctx.db.query("familyCodes").withIndex("by_digest",q=>q.eq("digest",d)).unique())throw Error("DUPLICATE_FAMILY_CODE");
 const family=await ctx.db.insert("families",{name,revision:0,createdBy:who});
 await ctx.db.insert("access",{family,subject:who,role:"owner"});await ctx.db.insert("familyCodes",{family,digest:d});return family;
}});
export const setFamilyCode=mutation({args:{family:v.id("families"),code:v.string()},handler:async(ctx,a)=>{
 await access(ctx,a.family,true,true);const d=await easyDigest(a.code);
 const collision=await ctx.db.query("familyCodes").withIndex("by_digest",q=>q.eq("digest",d)).unique();if(collision&&collision.family!==a.family)throw Error("DUPLICATE_FAMILY_CODE");
 const old=await ctx.db.query("familyCodes").withIndex("by_family",q=>q.eq("family",a.family)).unique();
 if(old)await ctx.db.patch(old._id,{digest:d});else await ctx.db.insert("familyCodes",{family:a.family,digest:d});
}});
export const hasFamilyCode=query({args:{family:v.id("families")},handler:async(ctx,a)=>{
 await access(ctx,a.family,true,true);return !!await ctx.db.query("familyCodes").withIndex("by_family",q=>q.eq("family",a.family)).unique();
}});
export const requestJoin=mutation({args:{code:v.string()},handler:async(ctx,{code})=>{
 const who=await subject(ctx);if(!familyCodePattern.test(code))return null;
 if(!await consumeBudget(ctx,"family-code:"+who,5,20)||!await consumeBudget(ctx,"family-code-global",20,100))return null;
 const d=await easyDigest(code),found=await ctx.db.query("familyCodes").withIndex("by_digest",q=>q.eq("digest",d)).unique();if(!found||!await ctx.db.get(found.family))return null;
 if(await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",found.family).eq("subject",who)).unique())return "member";
 if(await ctx.db.query("familyRequests").withIndex("by_family_subject",q=>q.eq("family",found.family).eq("subject",who)).unique())return "pending";
 if((await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",who)).take(4)).length>=4||(await ctx.db.query("familyRequests").withIndex("by_subject",q=>q.eq("subject",who)).take(4)).length>=4||(await ctx.db.query("familyRequests").withIndex("by_family",q=>q.eq("family",found.family)).take(12)).length>=12)return null;
 await ctx.db.insert("familyRequests",{family:found.family,subject:who});return "pending";
}});
export const myRequests=query({args:{},handler:async ctx=>{
 const who=await subject(ctx);const rows=await ctx.db.query("familyRequests").withIndex("by_subject",q=>q.eq("subject",who)).take(4);
 return Promise.all(rows.map(async r=>({id:r._id,name:(await ctx.db.get(r.family))?.name??"Famille"})));
}});
export const joinRequests=query({args:{family:v.id("families")},handler:async(ctx,a)=>{
 await access(ctx,a.family,true,true);const rows=await ctx.db.query("familyRequests").withIndex("by_family",q=>q.eq("family",a.family)).take(12);
 return Promise.all(rows.map(async r=>({id:r._id,name:(await ctx.db.get(r.subject as any) as any)?.displayName||"Compte "+r.subject.slice(-6)})));
}});
export const decideJoin=mutation({args:{family:v.id("families"),request:v.id("familyRequests"),approve:v.boolean(),role:v.union(v.literal("editor"),v.literal("reader"),v.literal("senior"))},handler:async(ctx,a)=>{
 await access(ctx,a.family,true,true);const r=await ctx.db.get(a.request);if(!r||r.family!==a.family)throw Error("ACCESS_DENIED");
 if(a.approve){
  const existing=await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",a.family).eq("subject",r.subject)).unique();
  if(!existing){
   await familyCapacity(ctx,a.family);
   if((await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",r.subject)).take(4)).length>=4)throw Error("MEMBERSHIP_LIMIT");
   await ctx.db.insert("access",{family:a.family,subject:r.subject,role:a.role==="senior"?"reader":a.role,...(a.role==="senior"?{seniorOnly:true}:{})});
  }
 }
 await ctx.db.delete(r._id);
}});
export const namedMembers=query({args:{family:v.id("families")},handler:async(ctx,a)=>{
 await access(ctx,a.family,true,true);const rows=await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",a.family)).take(12);
 return Promise.all(rows.map(async r=>({subject:r.subject,role:r.seniorOnly?"senior":r.role,name:(await ctx.db.get(r.subject as any) as any)?.displayName||"Compte "+r.subject.slice(-6)})));
}});

// Separate receipts do not modify shared records or grant a senior permission to edit them.
export const acknowledgeReminder=mutation({args:{family:v.id("families"),key:v.string(),confirmedAt:v.number()},handler:async(ctx,a)=>{
 await access(ctx,a.family);const now=Date.now();
 if(a.key.length>512||!Number.isSafeInteger(a.confirmedAt)||a.confirmedAt>now+120000||a.confirmedAt<now-7*86400000)throw Error("INVALID_REMINDER");
 let parsed:any;try{parsed=JSON.parse(a.key)}catch{throw Error("INVALID_REMINDER")}
 if(!Array.isArray(parsed)||parsed.length!==4||typeof parsed[0]!=="string"||!safe(parsed[0])||typeof parsed[1]!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(parsed[1])||typeof parsed[2]!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(parsed[2])||!Number.isInteger(parsed[3])||parsed[3]<1||parsed[3]>10080||JSON.stringify(parsed)!==a.key)throw Error("INVALID_REMINDER");
 const [event,date,time,lead]=parsed;
 const existing=await ctx.db.query("reminderAcknowledgments").withIndex("by_key",q=>q.eq("family",a.family).eq("key",a.key)).unique();if(existing)return {accepted:true,replayed:true};
 const row=await ctx.db.query("records").withIndex("by_record",q=>q.eq("family",a.family).eq("kind","event").eq("key",event)).unique();
 if(!row?.payload)return {accepted:false};
 const e=JSON.parse(row.payload);if(!e.reminder||e.date!==date||e.time!==time)return {accepted:false};
 const pref=await ctx.db.query("records").withIndex("by_record",q=>q.eq("family",a.family).eq("kind","pref").eq("key","leadTimes")).unique();
 const leads=e.reminderLeads??(pref?.payload?JSON.parse(pref.payload):[60,15]);if(!Array.isArray(leads)||!leads.includes(lead))return {accepted:false};
 // Bound the client timestamp to the scheduled reminder, allowing all civil timezone offsets.
 const scheduled=Date.parse(date+"T"+time+":00Z")-lead*60000;if(!Number.isFinite(scheduled)||Math.abs(a.confirmedAt-scheduled)>36*3600000)return {accepted:false};
 await ctx.db.insert("reminderAcknowledgments",{family:a.family,key:a.key,event,date,time,lead,confirmedAt:a.confirmedAt,receivedAt:now});return {accepted:true,replayed:false};
}});
export const reminderConfirmations=query({args:{family:v.id("families"),event:v.string(),date:v.string(),time:v.string()},handler:async(ctx,a)=>{
 const member=await access(ctx,a.family);if(member.seniorOnly)throw Error("ACCESS_DENIED");if(!safe(a.event)||a.date.length!==10||a.time.length!==5)throw Error("INVALID_REMINDER");
 return (await ctx.db.query("reminderAcknowledgments").withIndex("by_event",q=>q.eq("family",a.family).eq("event",a.event).eq("date",a.date).eq("time",a.time)).take(12)).map(({lead,confirmedAt,receivedAt})=>({lead,confirmedAt,receivedAt}));
}});

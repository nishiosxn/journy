import {v} from "convex/values";
import {internalMutation} from "./typed";
import {isShortInvitation,validInvitation,normalizeInvitation} from "../shared/invitation";
export const MAX_ACCOUNTS=50,MAX_MEMBERS=12,MAX_INVITES_DAY=10;
export const validCode=(code:string)=>validInvitation(normalizeInvitation(code));
export async function codeDigest(code:string){code=normalizeInvitation(code);if(!validCode(code))throw Error("INVITATION_REQUIRED");const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("")}
export async function familyCapacity(ctx:any,family:any){const rows=await ctx.db.query("access").withIndex("by_family_subject",(q:any)=>q.eq("family",family)).take(MAX_MEMBERS);if(rows.length>=MAX_MEMBERS)throw Error("FAMILY_LIMIT")}
export async function inviteFor(ctx:any,code:string){const digest=await codeDigest(code);const i=await ctx.db.query("invitations").withIndex("by_digest",(q:any)=>q.eq("digest",digest)).unique();if(!i||i.used||i.expires<=Date.now())throw Error("INVITATION_REQUIRED");if(!await ctx.db.get(i.family))throw Error("INVITATION_REQUIRED");return i}
export async function admit(ctx:any,code:string){const digest=await codeDigest(code);const owner=await ctx.db.query("ownerCodes").withIndex("by_digest",(q:any)=>q.eq("digest",digest)).unique();if(owner&&!owner.used&&owner.expires>Date.now())return {owner};const invite=await inviteFor(ctx,code);await familyCapacity(ctx,invite.family);return {invite}}
export const issueOwnerCode=internalMutation({args:{digest:v.string()},handler:async(ctx,{digest})=>{if(!/^[a-f0-9]{64}$/.test(digest))throw Error("INVALID_DIGEST");const existing=await ctx.db.query("ownerCodes").withIndex("by_digest",q=>q.eq("digest",digest)).unique();if(existing)throw Error("DUPLICATE_CODE");const rows=await ctx.db.query("ownerCodes").take(8);for(const r of rows)if(!r.used&&r.expires<=Date.now())await ctx.db.delete(r._id);if(rows.filter(r=>r.used||r.expires>Date.now()).length>=8)throw Error("OWNER_CODE_LIMIT");await ctx.db.insert("ownerCodes",{digest,expires:Date.now()+86400000,used:false});return null}});

// Fixed global budget for syntactically valid short-code requests. Both public redemption routes share it.
 // A rejected lookup MUST return a normal result so its transaction commits the counter.
 // Legacy 192-bit codes keep their old API behavior. The global short-code limit can temporarily delay legitimate users under abuse.
export const SHORT_INVITE_WINDOW_MS=15*60*1000,SHORT_INVITE_WINDOW_LIMIT=20,SHORT_INVITE_DAILY_LIMIT=100;
export async function allowShortInvitationAttempt(ctx:any,code:string){
 if(!isShortInvitation(normalizeInvitation(code)))return true;
 const now=Date.now(),window=Math.floor(now/SHORT_INVITE_WINDOW_MS),day=Math.floor(now/86400000);
 const row=await ctx.db.query("inviteAttemptBudget").withIndex("by_key",(q:any)=>q.eq("key","short-code-global")).unique();
 const attempts=row?.window===window?row.attempts:0,dayAttempts=row?.day===day?row.dayAttempts:0;
 if(attempts>=SHORT_INVITE_WINDOW_LIMIT||dayAttempts>=SHORT_INVITE_DAILY_LIMIT)return false;
 const update={key:"short-code-global",window,day,attempts:attempts+1,dayAttempts:dayAttempts+1};
 if(row)await ctx.db.patch(row._id,update);else await ctx.db.insert("inviteAttemptBudget",update);
 return true;
}
export {isShortInvitation,normalizeInvitation};

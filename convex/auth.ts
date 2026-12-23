import {seniorAccountRestricted} from "./senior_access";
import {anyApi,componentsGeneric} from "convex/server";
import {v} from "convex/values";
import {mutation,query} from "./typed";
import {getAuthUserId} from "@convex-dev/auth/server";
import {cleanName} from "../shared/family-admin";
import {admit,familyCapacity,MAX_ACCOUNTS,allowShortInvitationAttempt,isShortInvitation,normalizeInvitation} from "./admission";
import {consumeBudget} from "./easy_budget";
import {DEFAULT_MIN_PASSWORD_LENGTH} from "@convex-dev/auth/methods/username-password";
import {setupConvexAuth} from "@convex-dev/auth/server";
import {setupUsernamePassword} from "@convex-dev/auth/methods/username-password/server";
// Generic references allow the isolated build before an authorized cloud deployment.
// The deployment must generate and validate component bindings before release.
const c=componentsGeneric() as any;
// Each family operation resolves the live session, not merely the JWT signature.
// Five minutes reduces refresh overhead while keeping short-lived access credentials.
const auth=setupConvexAuth({component:c.auth,accessTokenTtlSeconds:300,sessionMaxLifetimeSeconds:365*24*60*60,refreshInactivityTimeoutSeconds:90*24*60*60});
export const {signOut,refreshSession,isAuthenticated}=auth;
const methods=setupUsernamePassword(auth,{component:c.authPassword,usernameComponent:c.authUsername}).attachUserCallbacks({createUser:anyApi.users.createUser as any});

// Only the guarded handler is exported; pinned library mutation handler is exercised by CI.
export const {signInWithUsernamePassword,changePassword}=methods;
export const signUpWithUsernamePassword=mutation({args:{username:v.string(),password:v.string(),code:v.optional(v.string()),standalone:v.optional(v.boolean())},handler:async(ctx,a)=>{
 const actor=await getAuthUserId(ctx);if(actor&&await seniorAccountRestricted(ctx,String(actor)))throw Error("ACCESS_DENIED");
 if(a.username.trim().length<3||a.username.length>60||a.password.length<DEFAULT_MIN_PASSWORD_LENGTH||a.password.length>128)throw Error("INVITATION_REQUIRED");
 if(a.standalone===true&&!a.code){
  if(!await consumeBudget(ctx,"public-signup",10,25))return {status:"error" as const,userError:{error:"INVITATION_REQUIRED" as const}};
  if((await ctx.db.query("users").take(MAX_ACCOUNTS)).length>=MAX_ACCOUNTS)return {status:"error" as const,userError:{error:"INVITATION_REQUIRED" as const}};
  const handler=(methods.signUpWithUsernamePassword as unknown as {_handler?:(ctx:unknown,args:{username:string;password:string})=>Promise<any>})._handler;
  if(typeof handler!=="function")throw Error("SIGNUP_ADAPTER_UNAVAILABLE");
  const result=await handler(ctx,{username:a.username.trim(),password:a.password});
  if(result.status==="complete")await ctx.db.patch(result.tokens.userId as any,{displayName:a.username.trim()});
  return result;
 }
 if(!a.code)throw Error("INVITATION_REQUIRED");
 const code=normalizeInvitation(a.code),short=isShortInvitation(code);
 const refused=()=>({status:"error" as const,userError:{error:"INVITATION_REQUIRED" as const}});
 if(short&&!await allowShortInvitationAttempt(ctx,code))return refused();
 let grant:Awaited<ReturnType<typeof admit>>;
 try{grant=await admit(ctx,code)}catch(e){if(short&&e instanceof Error&&/INVITATION_REQUIRED|FAMILY_LIMIT/.test(e.message))return refused();throw e;}

 if((await ctx.db.query("users").take(MAX_ACCOUNTS)).length>=MAX_ACCOUNTS)throw Error("ACCOUNT_LIMIT");
 const handler=(methods.signUpWithUsernamePassword as unknown as {_handler?:(ctx:unknown,args:{username:string;password:string})=>Promise<any>})._handler;
 if(typeof handler!=="function")throw Error("SIGNUP_ADAPTER_UNAVAILABLE");
 const result=await handler(ctx,{username:a.username,password:a.password});
 if(result.status!=="complete")return result;
 const who=String(result.tokens.userId);
 await ctx.db.patch(result.tokens.userId as any,{displayName:a.username.trim()});
 if(grant.owner){await ctx.db.patch(result.tokens.userId as any,{ownerGrant:true});await ctx.db.patch(grant.owner._id,{used:true})}
 else if(grant.invite){await ctx.db.insert("access",{family:grant.invite.family,subject:who,role:grant.invite.role});await ctx.db.patch(grant.invite._id,{used:true})}
 return result;
}});

// Isolated candidate: creation must not replace the administrator's session.
export const createProche=mutation({args:{family:v.id("families"),username:v.string(),password:v.string(),firstName:v.string(),lastName:v.optional(v.string()),role:v.optional(v.union(v.literal("editor"),v.literal("senior")))},handler:async(ctx,a)=>{
 const admin=await getAuthUserId(ctx);if(!admin)throw Error("AUTH_REQUIRED");
 const member=await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",a.family).eq("subject",String(admin))).unique();
 if(!member||member.role!=="owner"||member.seniorOnly)throw Error("ACCESS_DENIED");
 const username=a.username.trim(),firstName=cleanName(a.firstName),lastName=cleanName(a.lastName??"",false);
 if(username.length<3||username.length>60||a.password.length<DEFAULT_MIN_PASSWORD_LENGTH||a.password.length>128)throw Error("INVALID_CREDENTIALS");
 await familyCapacity(ctx,a.family);
 if((await ctx.db.query("users").take(MAX_ACCOUNTS)).length>=MAX_ACCOUNTS)throw Error("ACCOUNT_LIMIT");
 if(!await consumeBudget(ctx,"admin-signup:"+String(admin),5,10)||!await consumeBudget(ctx,"admin-signup-global",10,25))return {ok:false};
 const handler=(methods.signUpWithUsernamePassword as unknown as {_handler?:(ctx:unknown,args:{username:string;password:string})=>Promise<any>})._handler;
 if(typeof handler!=="function")throw Error("SIGNUP_ADAPTER_UNAVAILABLE");
 const result=await handler(ctx,{username,password:a.password});
 if(result.status!=="complete")return {ok:false,error:String(result.userError?.error??"INVALID_CREDENTIALS")};
 const created=result.tokens.userId;
 if(String(created)===String(admin)||await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",String(created))).first())throw Error("ACCOUNT_ALREADY_EXISTS");
 await ctx.db.patch(created as any,{displayName:firstName,...(a.role==="senior"?{managedSeniorBy:String(admin)}:{})});
 await ctx.db.insert("access",{family:a.family,subject:String(created),role:a.role==="senior"?"reader":"editor",...(a.role==="senior"?{seniorOnly:true}:{}),firstName,lastName});
 return {ok:true};
}});


// Credential changes are global, not family-scoped. Only an owner who controls
// every membership of a dedicated senior account can manage its credentials.
async function manageableSenior(ctx:any,family:any,subject:string){
 const admin=await getAuthUserId(ctx);if(!admin||String(admin)===subject)return null;
 const memberships=await ctx.db.query("access").withIndex("by_subject",(q:any)=>q.eq("subject",subject)).take(5);
 if(!memberships.length||memberships.length>4||!memberships.some((m:any)=>m.family===family)||!memberships.every((m:any)=>m.role==="reader"&&m.seniorOnly===true))return null;
 for(const m of memberships){
  const owner=await ctx.db.query("access").withIndex("by_family_subject",(q:any)=>q.eq("family",m.family).eq("subject",String(admin))).unique();
  if(!owner||owner.role!=="owner"||owner.seniorOnly)return null;
 }
 const user=await ctx.db.get(subject as any);if(!user)return null;
 return {admin:String(admin),count:memberships.length,requiresCurrentPassword:user.managedSeniorBy!==String(admin)};
}
export const seniorCredentials=query({args:{family:v.id("families"),subject:v.string()},handler:async(ctx,a)=>{
 const allowed=await manageableSenior(ctx,a.family,a.subject);if(!allowed)return null;
 const username=await ctx.runQuery(c.authUsername.public.getUsername,{userId:a.subject});
 return {username,spaces:allowed.count,requiresCurrentPassword:allowed.requiresCurrentPassword};
}});
export const updateSeniorCredentials=mutation({args:{family:v.id("families"),subject:v.string(),username:v.string(),newPassword:v.optional(v.string()),adminPassword:v.string(),currentPassword:v.optional(v.string())},handler:async(ctx,a)=>{
 const allowed=await manageableSenior(ctx,a.family,a.subject);if(!allowed)throw Error("ACCESS_DENIED");
 if(!await consumeBudget(ctx,"senior-credential:"+allowed.admin,5,20)||!await consumeBudget(ctx,"senior-credential-global",20,100))return {ok:false,error:"RATE_LIMITED"};
 if(!a.adminPassword||a.adminPassword.length>128)return {ok:false,error:"INVALID_ADMIN_PASSWORD"};
 if(allowed.requiresCurrentPassword&&(!a.currentPassword||a.currentPassword.length>128))return {ok:false,error:"CURRENT_PASSWORD_REQUIRED"};
 const verified=await ctx.runMutation(c.authPassword.public.verifyPassword,{userId:allowed.admin,password:a.adminPassword});
 if(!verified.success)return {ok:false,error:verified.userError?.error==="RATE_LIMITED"?"RATE_LIMITED":"INVALID_ADMIN_PASSWORD"};
 if(allowed.requiresCurrentPassword){
  const current=await ctx.runMutation(c.authPassword.public.verifyPassword,{userId:a.subject,password:a.currentPassword});
  if(!current.success)return {ok:false,error:current.userError?.error==="RATE_LIMITED"?"RATE_LIMITED":"INVALID_CURRENT_PASSWORD"};
 }
 const username=a.username.trim();
 if(username.length<3||username.length>60||a.newPassword!==undefined&&(a.newPassword.length<DEFAULT_MIN_PASSWORD_LENGTH||a.newPassword.length>100||a.newPassword!==a.newPassword.trim()))return {ok:false,error:"INVALID_CREDENTIALS"};
 const old=await ctx.runQuery(c.authUsername.public.getUsername,{userId:a.subject});
 if(!old)throw Error("ACCOUNT_NOT_FOUND");
 const taken=await ctx.runQuery(c.authUsername.public.getUserIdByUsername,{username});
 if(taken!==null&&taken!==a.subject)return {ok:false,error:"USERNAME_TAKEN"};
 if(a.newPassword!==undefined){
  const updated=await ctx.runMutation(c.authPassword.public._internal_dangerous_setPassword,{userId:a.subject,password:a.newPassword,minimumLength:DEFAULT_MIN_PASSWORD_LENGTH});
  if(!updated.success)return {ok:false,error:String(updated.userError?.error??"INVALID_CREDENTIALS")};
 }
 if(username!==old){
  const renamed=await ctx.runMutation(c.authUsername.public.setUsername,{userId:a.subject,username});
  if(!renamed.success)throw Error("USERNAME_UPDATE_FAILED");
 }
 if(a.newPassword!==undefined){
  const sessions=await ctx.runQuery(c.auth.public.listSessions,{userId:a.subject});
  await ctx.runMutation(c.auth.public.revokeSessions,{sessionIds:sessions.map((s:any)=>s.sessionId)});
 }
 return {ok:true};
}});

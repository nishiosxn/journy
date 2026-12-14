import {anyApi,componentsGeneric} from "convex/server";
import {v} from "convex/values";
import {mutation} from "./typed";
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
export const createProche=mutation({args:{family:v.id("families"),username:v.string(),password:v.string(),firstName:v.string(),lastName:v.optional(v.string())},handler:async(ctx,a)=>{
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
 if(result.status!=="complete")return {ok:false};
 const created=result.tokens.userId;
 if(String(created)===String(admin)||await ctx.db.query("access").withIndex("by_subject",q=>q.eq("subject",String(created))).first())throw Error("ACCOUNT_ALREADY_EXISTS");
 await ctx.db.patch(created as any,{displayName:firstName});
 await ctx.db.insert("access",{family:a.family,subject:String(created),role:"editor",firstName,lastName});
 return {ok:true};
}});

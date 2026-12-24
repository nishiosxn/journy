import {v} from "convex/values";
import {getAuthUserId} from "@convex-dev/auth/server";
import {action,internalMutation} from "./_generated/server";
import {internal} from "./_generated/api";
import {checkedRelayCoordinates,fetchRelayReading,nextWeatherBudget,WEATHER_RELAY_GLOBAL_DAY,WEATHER_RELAY_GLOBAL_WINDOW,WEATHER_RELAY_FAMILY_DAY,WEATHER_RELAY_FAMILY_WINDOW,type RelayReading} from "../shared/weather-relay";

declare const process:{env:Record<string,string|undefined>};

// Existing live session + current family membership. No record or preference is read.
export const reserve=internalMutation({
 args:{family:v.id("families")},
 returns:v.boolean(),
 handler:async(ctx,{family})=>{
  const user=await getAuthUserId(ctx);
  if(!user)throw Error("AUTH_REQUIRED");
  const member=await ctx.db.query("access").withIndex("by_family_subject",q=>q.eq("family",family).eq("subject",String(user))).unique();
  if(!member)throw Error("ACCESS_DENIED");
  const now=Date.now(),globalKey="global",familyKey="family:"+family;
  const global=await ctx.db.query("weatherRelayBudget").withIndex("by_key",q=>q.eq("key",globalKey)).unique();
  const local=await ctx.db.query("weatherRelayBudget").withIndex("by_key",q=>q.eq("key",familyKey)).unique();
  const g=nextWeatherBudget(global,now,WEATHER_RELAY_GLOBAL_WINDOW,WEATHER_RELAY_GLOBAL_DAY);
  const f=nextWeatherBudget(local,now,WEATHER_RELAY_FAMILY_WINDOW,WEATHER_RELAY_FAMILY_DAY);
  if(!g||!f)return false;
  if(global)await ctx.db.patch(global._id,g);else await ctx.db.insert("weatherRelayBudget",{key:globalKey,...g});
  if(local)await ctx.db.patch(local._id,f);else await ctx.db.insert("weatherRelayBudget",{key:familyKey,...f});
  return true;
 }
});
export const forecast=action({
 args:{family:v.id("families"),latitude:v.number(),longitude:v.number()},
 returns:v.object({temperature:v.number(),code:v.number(),isDay:v.optional(v.boolean())}),
 handler:async(ctx,args):Promise<RelayReading>=>{
  // Disabled on the live service until the operator explicitly verifies plan and quota.
  if(process.env.JOURNY_WEATHER_RELAY!=="true")throw Error("WEATHER_RELAY_DISABLED");
  const p=checkedRelayCoordinates(args.latitude,args.longitude);
  if(!await ctx.runMutation(internal.weather.reserve,{family:args.family}))throw Error("WEATHER_RELAY_LIMIT");
  // Only for the disposable local integration suite.
  if(process.env.JOURNY_LOCAL_TEST==="true"&&process.env.JOURNY_WEATHER_RELAY_FIXTURE==="true")return {temperature:12,code:3,isDay:true};
  return await fetchRelayReading(p.latitude,p.longitude);
 }
});

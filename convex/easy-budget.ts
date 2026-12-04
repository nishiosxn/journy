// Explicit quotas for standalone registration and the user-chosen family code.
// Rejected lookups return normally, so the counter is committed.
export async function consumeBudget(ctx:any,key:string,windowLimit:number,dayLimit:number){
 const now=Date.now(),window=Math.floor(now/900000),day=Math.floor(now/86400000);
 const row=await ctx.db.query("inviteAttemptBudget").withIndex("by_key",(q:any)=>q.eq("key",key)).unique();
 const attempts=row?.window===window?row.attempts:0,dayAttempts=row?.day===day?row.dayAttempts:0;
 if(attempts>=windowLimit||dayAttempts>=dayLimit)return false;
 const update={key,window,day,attempts:attempts+1,dayAttempts:dayAttempts+1};
 if(row)await ctx.db.patch(row._id,update);else await ctx.db.insert("inviteAttemptBudget",update);return true;
}

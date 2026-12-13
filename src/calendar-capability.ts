// Build approval and an actual, current, family-scoped server permit are both required.
let cloudCalendarAllowed=false;
export function setCloudCalendarAllowed(allowed:boolean){cloudCalendarAllowed=allowed===true}
export function extendedCalendarWrites(){
 const env=import.meta.env;
 return env.VITE_JOURNY_SYNC_PREVIEW!=='true'||((env.VITE_JOURNY_LOCAL_TEST==='true'||env.VITE_JOURNY_EXTENDED_CALENDAR==='true')&&cloudCalendarAllowed);
}

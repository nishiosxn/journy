// Two-phase rollout: reader-compatible production builds do not create extended records.
// The explicit write switch is reserved for a separately approved release.
export function extendedCalendarWrites(){
 return import.meta.env.VITE_JOURNY_SYNC_PREVIEW!=='true'||import.meta.env.VITE_JOURNY_LOCAL_TEST==='true'||import.meta.env.VITE_JOURNY_EXTENDED_CALENDAR==='true';
}

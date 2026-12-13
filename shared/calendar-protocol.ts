// Calendar protocol v2: the old client's strict validator cannot parse extended events.
export const CALENDAR_PROTOCOL=2;
export const CALENDAR_OFFLINE_DRAIN_MS=24*60*60*1000+5*60*1000;
export type CalendarFamily={calendarV2Since?:number;calendarV2Used?:boolean};
export function calendarRequiresV2(f:CalendarFamily){return f.calendarV2Since!==undefined||f.calendarV2Used===true}
export function acceptsCalendarProtocol(f:CalendarFamily,protocol?:number){return protocol===CALENDAR_PROTOCOL||protocol===undefined&&!calendarRequiresV2(f)}
export function calendarWritesReady(f:CalendarFamily,protocol:number|undefined,now:number,enabled:boolean,localTest=false){
 return protocol===CALENDAR_PROTOCOL&&enabled&&typeof f.calendarV2Since==='number'&&Number.isSafeInteger(f.calendarV2Since)&&f.calendarV2Since>0&&now>=f.calendarV2Since&&(localTest||now-f.calendarV2Since>=CALENDAR_OFFLINE_DRAIN_MS);
}

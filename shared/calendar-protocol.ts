// Compatibility mode projects optional birthday contacts for legacy clients.
// The previous drain mode remains supported for families already using it.
export const CALENDAR_PROTOCOL=4;
export const CALENDAR_OFFLINE_DRAIN_MS=24*60*60*1000+5*60*1000;
export type CalendarFamily={calendarV2Since?:number;calendarV2Used?:boolean;birthdayV3Since?:number;birthdayV3Used?:boolean;permissionV3Used?:boolean;birthdayCompatibilityV1?:boolean};
export function calendarRequiresV2(f:CalendarFamily){return f.calendarV2Since!==undefined||f.calendarV2Used===true}
export function birthdayRequiresV3(f:CalendarFamily){return f.birthdayCompatibilityV1!==true&&(f.birthdayV3Since!==undefined||f.birthdayV3Used===true||f.permissionV3Used===true)}
export function acceptsCalendarProtocol(f:CalendarFamily,protocol?:number){return protocol===4||protocol===3||(!birthdayRequiresV3(f)&&(protocol===2||protocol===undefined&&!calendarRequiresV2(f)))}
export function calendarWritesReady(f:CalendarFamily,protocol:number|undefined,now:number,enabled:boolean,localTest=false){
 return (protocol===2||protocol===3||protocol===4)&&acceptsCalendarProtocol(f,protocol)&&enabled&&typeof f.calendarV2Since==='number'&&Number.isSafeInteger(f.calendarV2Since)&&f.calendarV2Since>0&&now>=f.calendarV2Since&&(localTest||now-f.calendarV2Since>=CALENDAR_OFFLINE_DRAIN_MS);
}
export function birthdayWritesReady(f:CalendarFamily,protocol:number|undefined,now:number,enabled:boolean,localTest=false){
 return enabled&&(f.birthdayCompatibilityV1===true?protocol===4:(protocol===3||protocol===4)&&typeof f.birthdayV3Since==='number'&&Number.isSafeInteger(f.birthdayV3Since)&&f.birthdayV3Since>0&&now>=f.birthdayV3Since&&(localTest||now-f.birthdayV3Since>=CALENDAR_OFFLINE_DRAIN_MS));
}

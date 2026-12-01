// Realtime subscriptions remain the primary trigger; periodic pulls are a safety net.
export const HEARTBEAT_MS=5*60*1000;
export const PERMIT_REFRESH_MS=6*60*60*1000;
export const heartbeatDue=(last:number,clock:number,urgent=false)=>urgent||clock-last>=HEARTBEAT_MS||clock<last;
export const permitRefreshDue=(last:number,clock:number)=>clock-last>=PERMIT_REFRESH_MS;

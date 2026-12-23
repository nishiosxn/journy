// Build approval and an actual, current, family-scoped server permit are both required.
let cloudCalendarAllowed=false;
export function setCloudCalendarAllowed(allowed:boolean){cloudCalendarAllowed=allowed===true}
export function extendedCalendarWrites(){
 const env=import.meta.env;
 return env.VITE_JOURNY_SYNC_PREVIEW!=='true'||((env.VITE_JOURNY_LOCAL_TEST==='true'||env.VITE_JOURNY_EXTENDED_CALENDAR==='true')&&cloudCalendarAllowed);
}

let cloudProfileAllowed=false,cloudSeniorAddAllowed=false,cloudSeniorEditAllowed=false,cloudBirthdayContactsAllowed=false;
export function setCloudFamilyFeatures(permit?:{seniorProfileWrites?:boolean;seniorAdd?:boolean;seniorEdit?:boolean;birthdayContactWrites?:boolean}){cloudBirthdayContactsAllowed=permit?.birthdayContactWrites===true;cloudProfileAllowed=permit?.seniorProfileWrites===true;cloudSeniorEditAllowed=permit?.seniorEdit===true;cloudSeniorAddAllowed=permit?.seniorAdd===true}
export function seniorProfileWrites(){return import.meta.env.VITE_JOURNY_SYNC_PREVIEW!=='true'||cloudProfileAllowed}
export function seniorAppointmentEdits(){return cloudSeniorEditAllowed}
export function seniorAppointmentWrites(){return cloudSeniorAddAllowed}

export function birthdayContactWrites(){return import.meta.env.VITE_JOURNY_SYNC_PREVIEW!=='true'||cloudBirthdayContactsAllowed}

export type PermissionIdentity={role:string;seniorOnly?:boolean;permissionVersion?:number};
export function samePermission(a:PermissionIdentity,b:PermissionIdentity){return a.role===b.role&&!!a.seniorOnly===!!b.seniorOnly&&(a.permissionVersion??0)===(b.permissionVersion??0)}

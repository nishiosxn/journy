import {anyApi,componentsGeneric} from "convex/server";
import {setupConvexAuth} from "@convex-dev/auth/server";
import {setupUsernamePassword} from "@convex-dev/auth/methods/username-password/server";
// Generic references allow the isolated build before an authorized cloud deployment.
// The deployment must generate and validate component bindings before release.
const c=componentsGeneric() as any;
// Each family operation resolves the live session, not merely the JWT signature.
// Five minutes reduces refresh overhead while keeping short-lived access credentials.
const auth=setupConvexAuth({component:c.auth,accessTokenTtlSeconds:300});
export const {signOut,refreshSession,isAuthenticated}=auth;
export const {signUpWithUsernamePassword,signInWithUsernamePassword,changePassword}=setupUsernamePassword(auth,{component:c.authPassword,usernameComponent:c.authUsername}).attachUserCallbacks({createUser:anyApi.users.createUser as any});

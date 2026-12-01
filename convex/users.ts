import {internalMutation} from "./typed";
import {v} from "convex/values";
export const createUser=internalMutation({args:{method:v.object({name:v.literal("usernamePassword"),profile:v.object({})})},returns:v.id("users"),handler:ctx=>ctx.db.insert("users",{})});

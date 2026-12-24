import {defineSchema,defineTable} from "convex/server";
import {v} from "convex/values";
export const role=v.union(v.literal("owner"),v.literal("editor"),v.literal("reader"));
export const photoCrop=v.object({x:v.number(),y:v.number(),zoom:v.number()});
export const kind=v.union(v.literal("event"),v.literal("birthday"),v.literal("message"),v.literal("photo"),v.literal("member"),v.literal("pref"));
export default defineSchema({
 weatherRelayBudget:defineTable({key:v.string(),window:v.number(),day:v.number(),attempts:v.number(),dayAttempts:v.number()}).index("by_key",["key"]),
 inviteAttemptBudget:defineTable({key:v.string(),window:v.number(),day:v.number(),attempts:v.number(),dayAttempts:v.number()}).index("by_key",["key"]),
 users:defineTable({ownerGrant:v.optional(v.boolean()),displayName:v.optional(v.string()),managedSeniorBy:v.optional(v.string())}),
 familyCodes:defineTable({family:v.id("families"),digest:v.string(),sealed:v.optional(v.object({iv:v.string(),ciphertext:v.string()}))}).index("by_family",["family"]).index("by_digest",["digest"]),
 familyRequests:defineTable({family:v.id("families"),subject:v.string()}).index("by_family_subject",["family","subject"]).index("by_subject",["subject"]).index("by_family",["family"]),
 ownerCodes:defineTable({digest:v.string(),expires:v.number(),used:v.boolean()}).index("by_digest",["digest"]),
 families:defineTable({name:v.string(),seniorName:v.optional(v.string()),revision:v.number(),createdBy:v.string(),photoBytes:v.optional(v.number()),calendarV2Since:v.optional(v.number()),calendarV2Used:v.optional(v.boolean()),birthdayV3Since:v.optional(v.number()),birthdayV3Used:v.optional(v.boolean()),permissionV3Used:v.optional(v.boolean()),birthdayCompatibilityV1:v.optional(v.boolean())}),
 birthdayLinks:defineTable({family:v.id("families"),birthday:v.string(),subject:v.string()}).index("by_family_birthday",["family","birthday"]).index("by_family_subject",["family","subject"]),
 profileAvatars:defineTable({family:v.id("families"),subject:v.string(),jpeg:v.string()}).index("by_family_subject",["family","subject"]),
 access:defineTable({family:v.id("families"),subject:v.string(),role,seniorOnly:v.optional(v.boolean()),firstName:v.optional(v.string()),lastName:v.optional(v.string()),permissionVersion:v.optional(v.number())}).index("by_family_subject",["family","subject"]).index("by_subject",["subject"]),
 invitations:defineTable({family:v.id("families"),digest:v.string(),role:v.union(v.literal("editor"),v.literal("reader")),expires:v.number(),used:v.boolean()}).index("by_digest",["digest"]).index("by_family",["family"]),
 records:defineTable({family:v.id("families"),kind,key:v.string(),payload:v.union(v.string(),v.null()),revision:v.number(),photoCrop:v.optional(photoCrop)}).index("by_record",["family","kind","key"]).index("by_revision",["family","revision"]),
 seniorDevices:defineTable({family:v.id("families"),subject:v.string(),device:v.string(),seenAt:v.number(),build:v.string()}).index("by_family",["family"]).index("by_family_subject_device",["family","subject","device"]),
 reminderAcknowledgments:defineTable({family:v.id("families"),key:v.string(),event:v.string(),date:v.string(),time:v.string(),lead:v.number(),confirmedAt:v.number(),receivedAt:v.number()}).index("by_key",["family","key"]).index("by_event",["family","event","date","time"]),
 receipts:defineTable({family:v.id("families"),subject:v.string(),operation:v.string(),revision:v.number()}).index("by_operation",["family","subject","operation"]),
 images:defineTable({family:v.id("families"),key:v.string(),storage:v.id("_storage"),bytes:v.number(),subject:v.string()}).index("by_photo",["family","key"]),
});
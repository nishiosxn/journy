import {queryGeneric,mutationGeneric,internalQueryGeneric,internalMutationGeneric,type DataModelFromSchemaDefinition,type QueryBuilder,type MutationBuilder} from "convex/server";
import type schema from "./schema";
type Model=DataModelFromSchemaDefinition<typeof schema>;
export const query:QueryBuilder<Model,"public">=queryGeneric;
export const mutation:MutationBuilder<Model,"public">=mutationGeneric;
export const internalQuery:QueryBuilder<Model,"internal">=internalQueryGeneric;
export const internalMutation:MutationBuilder<Model,"internal">=internalMutationGeneric;

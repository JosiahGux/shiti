import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";
export const questions = sqliteTable("questions", { id: text("id").primaryKey(), payload: text("payload").notNull() });
export const metadata = sqliteTable("metadata", { key: text("key").primaryKey(), value: text("value").notNull() });
export const learner = sqliteTable("learner", { userId: text("user_id").primaryKey(), body: text("body").notNull(), revision: integer("revision").notNull().default(0) });
export const mutations = sqliteTable("mutations", { userId: text("user_id").notNull(), id: text("id").notNull(), payload: text("payload").notNull(), createdAt: text("created_at").notNull() }, t => [primaryKey({ columns: [t.userId, t.id] })]);

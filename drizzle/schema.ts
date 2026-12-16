import { index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const scanRuns = mysqlTable(
  "scan_runs",
  {
    id: int("id").autoincrement().primaryKey(),
    userOpenId: varchar("userOpenId", { length: 64 }),
    tool: varchar("tool", { length: 32 }).notNull(),
    profile: varchar("profile", { length: 32 }).notNull(),
    target: varchar("target", { length: 253 }).notNull(),
    status: mysqlEnum("status", ["completed", "failed", "unavailable"]).notNull(),
    durationMs: int("durationMs").default(0).notNull(),
    hostsFound: int("hostsFound").default(0).notNull(),
    portsFound: int("portsFound").default(0).notNull(),
    message: text("message").notNull(),
    outputPreview: text("outputPreview"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => ({
    createdAtIdx: index("scan_runs_created_at_idx").on(table.createdAt),
  }),
);

export type ScanRun = typeof scanRuns.$inferSelect;
export type InsertScanRun = typeof scanRuns.$inferInsert;

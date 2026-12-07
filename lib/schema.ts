import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { normalizedSearchText } from "./search-sql";
export const companies = pgTable("companies", {
  id: text().primaryKey(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  description: text().notNull(),
  color: text().notNull(),
  initials: text().notNull(),
  logo: text(),
  robloxUrl: text("roblox_url"),
  discordUrl: text("discord_url"),
});
export const users = pgTable("users", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  nameChangedAt: timestamp("name_changed_at", { withTimezone: true }),
  passwordHash: text("password_hash").notNull(),
  role: text().notNull().default("editor"),
  active: boolean().notNull().default(true),
  sessionVersion: integer("session_version").notNull().default(0),
  recoveryKeyHash: text("recovery_key_hash"),
  recoveryKeyGeneratedAt: timestamp("recovery_key_generated_at", {
    withTimezone: true,
  }),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
export const memberships = pgTable(
  "memberships",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    companyId: text()
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("membership_unique").on(t.userId, t.companyId)],
);
export const accountSessions = pgTable(
  "account_sessions",
  {
    id: text().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    version: integer().notNull(),
    device: text().notNull(),
    browser: text(),
    os: text(),
    country: text(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    endReason: text("end_reason"),
  },
  (t) => [
    index("account_sessions_user_version_expiry").on(
      t.userId,
      t.version,
      t.expiresAt,
    ),
  ],
);
export const entries = pgTable(
  "entries",
  {
    id: text().primaryKey(),
    slug: text().notNull().unique(),
    companyId: text()
      .notNull()
      .references(() => companies.id),
    title: text().notNull(),
    summary: text().notNull(),
    body: text().notNull(),
    imageIds: text("image_ids").array(),
    category: text().notNull(),
    version: text(),
    status: text().notNull().default("draft"),
    featured: boolean().notNull().default(false),
    pinned: boolean().notNull().default(false),
    publishedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    authorId: text().references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("entry_publication").on(t.status, t.publishedAt),
    index("entry_company").on(t.companyId),
    index("entry_image_ids").using("gin", t.imageIds),
    index("entry_search_text").using(
      "gin",
      sql`${normalizedSearchText(t.title, t.summary, t.category, t.version, t.body)} gin_trgm_ops`,
    ),
  ],
);
export const activity = pgTable(
  "activity",
  {
    id: text().primaryKey(),
    userId: text().references(() => users.id, { onDelete: "set null" }),
    companyId: text().references(() => companies.id),
    action: text().notNull(),
    entityId: text(),
    snapshot: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("activity_created_id").on(t.createdAt, t.id),
    index("activity_company_created_id").on(t.companyId, t.createdAt, t.id),
  ],
);
export const attempts = pgTable("auth_attempts", {
  key: text().primaryKey(),
  count: integer().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});
export const discordDeliveryLimits = pgTable("discord_delivery_limits", {
  id: text().primaryKey(),
  lease: text().notNull(),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull(),
  blocked: boolean().default(false).notNull(),
});
export const discordLogSettings = pgTable("discord_log_settings", {
  id: text().primaryKey(),
  generation: text().notNull(),
  secret: text(),
  fingerprint: text(),
  lease: text(),
  inFlight: text("in_flight").array(),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  failures: integer().default(0).notNull(),
  uncertainCount: integer("uncertain_count").default(0).notNull(),
  error: text(),
  blocked: boolean().default(false).notNull(),
  lastDeliveredAt: timestamp("last_delivered_at", { withTimezone: true }),
  lastErrorAt: timestamp("last_error_at", { withTimezone: true }),
});
export const discordLogQueue = pgTable(
  "discord_log_queue",
  {
    id: text().primaryKey(),
    generation: text().notNull(),
    action: text().notNull(),
    actorId: text("actor_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    queuedAt: timestamp("queued_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("discord_log_queue_generation_time").on(
      t.generation,
      t.queuedAt,
      t.id,
    ),
  ],
);
export const announcements = pgTable(
  "announcements",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    message: text().notNull(),
    dismissible: boolean().default(false).notNull(),
    type: text().default("information").notNull(),
    linkLabel: text("link_label"),
    linkUrl: text("link_url"),
    dismissalRevision: integer("dismissal_revision").default(0).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    revision: integer().default(0).notNull(),
  },
  (t) => [index("announcements_publication").on(t.publishedAt)],
);
export const assets = pgTable("assets", {
  id: text().primaryKey(),
  uploadedBy: text("uploaded_by").references(() => users.id, {
    onDelete: "set null",
  }),
  data: text().notNull(),
  mime: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
export type Company = typeof companies.$inferSelect;
export type Entry = typeof entries.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;

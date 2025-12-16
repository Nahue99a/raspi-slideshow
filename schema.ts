import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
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

/**
 * Media files table for storing photos and videos metadata
 */
export const mediaFiles = mysqlTable("media_files", {
  id: int("id").autoincrement().primaryKey(),
  /** Original filename */
  filename: varchar("filename", { length: 255 }).notNull(),
  /** File type: photo or video */
  fileType: mysqlEnum("fileType", ["photo", "video"]).notNull(),
  /** MIME type of the file */
  mimeType: varchar("mimeType", { length: 100 }).notNull(),
  /** S3 storage key */
  storageKey: varchar("storageKey", { length: 500 }).notNull(),
  /** Public URL to access the file */
  url: text("url").notNull(),
  /** File size in bytes */
  fileSize: int("fileSize").notNull(),
  /** Display duration in seconds (only for photos, videos play full length) */
  displayDuration: int("displayDuration").default(5).notNull(),
  /** Display order in slideshow */
  displayOrder: int("displayOrder").default(0).notNull(),
  /** Whether this file is active in the slideshow */
  isActive: boolean("isActive").default(true).notNull(),
  /** Thumbnail URL for preview */
  thumbnailUrl: text("thumbnailUrl"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MediaFile = typeof mediaFiles.$inferSelect;
export type InsertMediaFile = typeof mediaFiles.$inferInsert;

/**
 * Slideshow settings table
 */
export const slideshowSettings = mysqlTable("slideshow_settings", {
  id: int("id").autoincrement().primaryKey(),
  /** Default display duration for new photos in seconds */
  defaultPhotoDuration: int("defaultPhotoDuration").default(5).notNull(),
  /** Whether to auto-start slideshow when new content is added */
  autoStartOnNewContent: boolean("autoStartOnNewContent").default(true).notNull(),
  /** Whether to turn on TV via CEC when new content is added */
  cecTurnOnTv: boolean("cecTurnOnTv").default(true).notNull(),
  /** Transition effect between slides */
  transitionEffect: mysqlEnum("transitionEffect", ["fade", "slide", "none"]).default("fade").notNull(),
  /** Shuffle order instead of sequential */
  shuffleOrder: boolean("shuffleOrder").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SlideshowSettings = typeof slideshowSettings.$inferSelect;
export type InsertSlideshowSettings = typeof slideshowSettings.$inferInsert;

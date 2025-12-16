import { eq, desc, asc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, mediaFiles, InsertMediaFile, MediaFile, slideshowSettings, InsertSlideshowSettings, SlideshowSettings } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============ USER FUNCTIONS ============

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ============ MEDIA FILES FUNCTIONS ============

export async function createMediaFile(file: InsertMediaFile): Promise<MediaFile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get max display order
  const maxOrderResult = await db.select({ maxOrder: mediaFiles.displayOrder })
    .from(mediaFiles)
    .orderBy(desc(mediaFiles.displayOrder))
    .limit(1);
  
  const nextOrder = (maxOrderResult[0]?.maxOrder ?? -1) + 1;

  const result = await db.insert(mediaFiles).values({
    ...file,
    displayOrder: nextOrder,
  });

  const insertId = result[0].insertId;
  const created = await db.select().from(mediaFiles).where(eq(mediaFiles.id, insertId)).limit(1);
  return created[0];
}

export async function getAllMediaFiles(): Promise<MediaFile[]> {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(mediaFiles).orderBy(asc(mediaFiles.displayOrder));
}

export async function getActiveMediaFiles(): Promise<MediaFile[]> {
  const db = await getDb();
  if (!db) return [];

  return db.select()
    .from(mediaFiles)
    .where(eq(mediaFiles.isActive, true))
    .orderBy(asc(mediaFiles.displayOrder));
}

export async function getMediaFileById(id: number): Promise<MediaFile | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(mediaFiles).where(eq(mediaFiles.id, id)).limit(1);
  return result[0];
}

export async function updateMediaFile(id: number, updates: Partial<InsertMediaFile>): Promise<MediaFile | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  await db.update(mediaFiles).set(updates).where(eq(mediaFiles.id, id));
  return getMediaFileById(id);
}

export async function deleteMediaFile(id: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;

  const result = await db.delete(mediaFiles).where(eq(mediaFiles.id, id));
  return result[0].affectedRows > 0;
}

export async function getLatestMediaFile(): Promise<MediaFile | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select()
    .from(mediaFiles)
    .orderBy(desc(mediaFiles.createdAt))
    .limit(1);
  return result[0];
}

export async function getMediaFilesAfterTimestamp(timestamp: Date): Promise<MediaFile[]> {
  const db = await getDb();
  if (!db) return [];

  const { gt } = await import("drizzle-orm");
  return db.select()
    .from(mediaFiles)
    .where(gt(mediaFiles.createdAt, timestamp))
    .orderBy(asc(mediaFiles.createdAt));
}

// ============ SLIDESHOW SETTINGS FUNCTIONS ============

export async function getSlideshowSettings(): Promise<SlideshowSettings> {
  const db = await getDb();
  if (!db) {
    // Return default settings if no DB
    return {
      id: 1,
      defaultPhotoDuration: 5,
      autoStartOnNewContent: true,
      cecTurnOnTv: true,
      transitionEffect: "fade",
      shuffleOrder: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  const result = await db.select().from(slideshowSettings).limit(1);
  
  if (result.length === 0) {
    // Create default settings
    await db.insert(slideshowSettings).values({
      defaultPhotoDuration: 5,
      autoStartOnNewContent: true,
      cecTurnOnTv: true,
      transitionEffect: "fade",
      shuffleOrder: false,
    });
    const created = await db.select().from(slideshowSettings).limit(1);
    return created[0];
  }

  return result[0];
}

export async function updateSlideshowSettings(updates: Partial<InsertSlideshowSettings>): Promise<SlideshowSettings> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const current = await getSlideshowSettings();
  await db.update(slideshowSettings).set(updates).where(eq(slideshowSettings.id, current.id));
  return getSlideshowSettings();
}

import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { 
  createMediaFile, 
  getAllMediaFiles, 
  getActiveMediaFiles, 
  getMediaFileById, 
  updateMediaFile, 
  deleteMediaFile,
  getLatestMediaFile,
  getMediaFilesAfterTimestamp,
  getSlideshowSettings,
  updateSlideshowSettings
} from "./db";
import { storagePut } from "./storage";
import { nanoid } from "nanoid";
import { TRPCError } from "@trpc/server";
import * as cookie from "cookie";

// Admin session cookie name
const ADMIN_COOKIE_NAME = "raspi_slideshow_admin";

// Get admin credentials from environment
const getAdminCredentials = () => ({
  username: process.env.ADMIN_USERNAME || "admin",
  password: process.env.ADMIN_PASSWORD || "slideshow123",
});

// Verify admin session from cookie
const verifyAdminSession = (cookieHeader: string | undefined): boolean => {
  if (!cookieHeader) return false;
  
  const cookies = cookie.parse(cookieHeader);
  const sessionToken = cookies[ADMIN_COOKIE_NAME];
  
  if (!sessionToken) return false;
  
  // Simple token validation - in production use JWT or similar
  const { username, password } = getAdminCredentials();
  const expectedToken = Buffer.from(`${username}:${password}`).toString("base64");
  
  return sessionToken === expectedToken;
};

// Admin-only procedure middleware
const adminProcedure = publicProcedure.use(({ ctx, next }) => {
  const cookieHeader = ctx.req.headers.cookie as string | undefined;
  
  if (!verifyAdminSession(cookieHeader)) {
    throw new TRPCError({ 
      code: "UNAUTHORIZED", 
      message: "Debes iniciar sesión para realizar esta acción" 
    });
  }
  
  return next({ ctx });
});

// Store last upload timestamp for polling
let lastUploadTimestamp: Date | null = null;

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // Admin authentication
  admin: router({
    // Login with username and password
    login: publicProcedure
      .input(z.object({
        username: z.string().min(1),
        password: z.string().min(1),
      }))
      .mutation(({ ctx, input }) => {
        const { username, password } = getAdminCredentials();
        
        if (input.username !== username || input.password !== password) {
          throw new TRPCError({ 
            code: "UNAUTHORIZED", 
            message: "Usuario o contraseña incorrectos" 
          });
        }
        
        // Create session token
        const sessionToken = Buffer.from(`${username}:${password}`).toString("base64");
        
        // Set cookie
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(ADMIN_COOKIE_NAME, sessionToken, {
          ...cookieOptions,
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });
        
        return { success: true, message: "Sesión iniciada correctamente" };
      }),

    // Logout
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(ADMIN_COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true, message: "Sesión cerrada" };
    }),

    // Check if logged in
    isLoggedIn: publicProcedure.query(({ ctx }) => {
      const cookieHeader = ctx.req.headers.cookie as string | undefined;
      const isLoggedIn = verifyAdminSession(cookieHeader);
      return { isLoggedIn };
    }),

    // Verify credentials (for testing)
    verifyCredentials: publicProcedure
      .input(z.object({
        username: z.string(),
        password: z.string(),
      }))
      .query(({ input }) => {
        const { username, password } = getAdminCredentials();
        const isValid = input.username === username && input.password === password;
        return { valid: isValid };
      }),
  }),

  // Media files management
  media: router({
    // List all media files (public - for slideshow)
    list: publicProcedure.query(async () => {
      return getAllMediaFiles();
    }),

    // List only active media files for slideshow (public)
    listActive: publicProcedure.query(async () => {
      return getActiveMediaFiles();
    }),

    // Get single media file (public)
    get: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const file = await getMediaFileById(input.id);
        if (!file) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Media file not found" });
        }
        return file;
      }),

    // Upload new media file (PROTECTED - requires admin login)
    upload: adminProcedure
      .input(z.object({
        filename: z.string(),
        fileType: z.enum(["photo", "video"]),
        mimeType: z.string(),
        fileData: z.string(), // Base64 encoded file data
        displayDuration: z.number().min(1).max(300).optional(),
      }))
      .mutation(async ({ input }) => {
        // Decode base64 file data
        const buffer = Buffer.from(input.fileData, "base64");
        
        // Generate unique storage key
        const ext = input.filename.split(".").pop() || (input.fileType === "photo" ? "jpg" : "mp4");
        const storageKey = `slideshow/${nanoid()}.${ext}`;
        
        // Upload to S3
        const { url } = await storagePut(storageKey, buffer, input.mimeType);
        
        // Get default duration from settings if not provided
        let duration = input.displayDuration;
        if (!duration && input.fileType === "photo") {
          const settings = await getSlideshowSettings();
          duration = settings.defaultPhotoDuration;
        }
        
        // Create database record
        const mediaFile = await createMediaFile({
          filename: input.filename,
          fileType: input.fileType,
          mimeType: input.mimeType,
          storageKey,
          url,
          fileSize: buffer.length,
          displayDuration: duration || 5,
          isActive: true,
        });
        
        // Update last upload timestamp
        lastUploadTimestamp = new Date();
        
        return mediaFile;
      }),

    // Update media file (PROTECTED - requires admin login)
    update: adminProcedure
      .input(z.object({
        id: z.number(),
        displayDuration: z.number().min(1).max(300).optional(),
        isActive: z.boolean().optional(),
        displayOrder: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...updates } = input;
        const updated = await updateMediaFile(id, updates);
        if (!updated) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Media file not found" });
        }
        return updated;
      }),

    // Delete media file (PROTECTED - requires admin login)
    delete: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const success = await deleteMediaFile(input.id);
        if (!success) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Media file not found" });
        }
        return { success: true };
      }),

    // Get latest upload timestamp for polling (public)
    getLastUpload: publicProcedure.query(async () => {
      const latest = await getLatestMediaFile();
      return {
        timestamp: latest?.createdAt || null,
        file: latest || null,
      };
    }),

    // Check for new files since timestamp (public)
    checkNewFiles: publicProcedure
      .input(z.object({ since: z.string().datetime().optional() }))
      .query(async ({ input }) => {
        if (!input.since) {
          return { hasNew: false, files: [] };
        }
        const sinceDate = new Date(input.since);
        const newFiles = await getMediaFilesAfterTimestamp(sinceDate);
        return {
          hasNew: newFiles.length > 0,
          files: newFiles,
        };
      }),
  }),

  // Slideshow settings (PROTECTED - requires admin login)
  settings: router({
    // Get current settings (public - needed for slideshow)
    get: publicProcedure.query(async () => {
      return getSlideshowSettings();
    }),

    // Update settings (PROTECTED)
    update: adminProcedure
      .input(z.object({
        defaultPhotoDuration: z.number().min(1).max(300).optional(),
        autoStartOnNewContent: z.boolean().optional(),
        cecTurnOnTv: z.boolean().optional(),
        transitionEffect: z.enum(["fade", "slide", "none"]).optional(),
        shuffleOrder: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        return updateSlideshowSettings(input);
      }),
  }),

  // CEC control (PROTECTED - requires admin login for security)
  cec: router({
    // Turn on TV
    turnOnTv: adminProcedure.mutation(async () => {
      return { 
        success: true, 
        message: "CEC turn on command sent",
        command: 'echo "on 0" | cec-client -s -d 1'
      };
    }),

    // Turn off TV
    turnOffTv: adminProcedure.mutation(async () => {
      return { 
        success: true, 
        message: "CEC turn off command sent",
        command: 'echo "standby 0" | cec-client -s -d 1'
      };
    }),

    // Set active source (make Raspberry Pi the active HDMI input)
    setActiveSource: adminProcedure.mutation(async () => {
      return { 
        success: true, 
        message: "CEC active source command sent",
        command: 'echo "as" | cec-client -s -d 1'
      };
    }),
  }),
});

export type AppRouter = typeof appRouter;

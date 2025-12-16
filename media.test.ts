import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the database functions
vi.mock("./db", () => ({
  getAllMediaFiles: vi.fn(),
  getActiveMediaFiles: vi.fn(),
  getMediaFileById: vi.fn(),
  createMediaFile: vi.fn(),
  updateMediaFile: vi.fn(),
  deleteMediaFile: vi.fn(),
  getLatestMediaFile: vi.fn(),
  getMediaFilesAfterTimestamp: vi.fn(),
  getSlideshowSettings: vi.fn(),
  updateSlideshowSettings: vi.fn(),
}));

// Mock storage
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ url: "https://example.com/test.jpg", key: "test-key" }),
}));

import * as db from "./db";

// Set test credentials
beforeEach(() => {
  process.env.ADMIN_USERNAME = "testadmin";
  process.env.ADMIN_PASSWORD = "testpass123";
});

function createTestContext(withAuth: boolean = false): TrpcContext {
  // Create valid session token if auth is needed
  const sessionToken = Buffer.from("testadmin:testpass123").toString("base64");
  const cookieHeader = withAuth ? `raspi_slideshow_admin=${sessionToken}` : undefined;
  
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {
        cookie: cookieHeader,
      },
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
      cookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("media.list", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty array when no media files exist", async () => {
    vi.mocked(db.getAllMediaFiles).mockResolvedValue([]);
    
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.media.list();
    
    expect(result).toEqual([]);
    expect(db.getAllMediaFiles).toHaveBeenCalledTimes(1);
  });

  it("returns list of media files", async () => {
    const mockFiles = [
      {
        id: 1,
        filename: "test.jpg",
        fileType: "photo" as const,
        mimeType: "image/jpeg",
        storageKey: "slideshow/abc123.jpg",
        url: "https://example.com/test.jpg",
        fileSize: 1024,
        displayDuration: 5,
        displayOrder: 0,
        isActive: true,
        thumbnailUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    
    vi.mocked(db.getAllMediaFiles).mockResolvedValue(mockFiles);
    
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.media.list();
    
    expect(result).toHaveLength(1);
    expect(result[0].filename).toBe("test.jpg");
  });
});

describe("media.listActive", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns only active media files", async () => {
    const mockFiles = [
      {
        id: 1,
        filename: "active.jpg",
        fileType: "photo" as const,
        mimeType: "image/jpeg",
        storageKey: "slideshow/abc123.jpg",
        url: "https://example.com/active.jpg",
        fileSize: 1024,
        displayDuration: 5,
        displayOrder: 0,
        isActive: true,
        thumbnailUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    
    vi.mocked(db.getActiveMediaFiles).mockResolvedValue(mockFiles);
    
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.media.listActive();
    
    expect(result).toHaveLength(1);
    expect(result[0].isActive).toBe(true);
  });
});

describe("settings.get", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns slideshow settings", async () => {
    const mockSettings = {
      id: 1,
      defaultPhotoDuration: 5,
      autoStartOnNewContent: true,
      cecTurnOnTv: true,
      transitionEffect: "fade" as const,
      shuffleOrder: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    vi.mocked(db.getSlideshowSettings).mockResolvedValue(mockSettings);
    
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.settings.get();
    
    expect(result.defaultPhotoDuration).toBe(5);
    expect(result.cecTurnOnTv).toBe(true);
    expect(result.transitionEffect).toBe("fade");
  });
});

describe("settings.update (protected)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates slideshow settings when authenticated", async () => {
    const updatedSettings = {
      id: 1,
      defaultPhotoDuration: 10,
      autoStartOnNewContent: true,
      cecTurnOnTv: false,
      transitionEffect: "slide" as const,
      shuffleOrder: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    vi.mocked(db.updateSlideshowSettings).mockResolvedValue(updatedSettings);
    
    // Use authenticated context
    const ctx = createTestContext(true);
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.settings.update({
      defaultPhotoDuration: 10,
      cecTurnOnTv: false,
      transitionEffect: "slide",
      shuffleOrder: true,
    });
    
    expect(result.defaultPhotoDuration).toBe(10);
    expect(result.cecTurnOnTv).toBe(false);
    expect(result.transitionEffect).toBe("slide");
    expect(result.shuffleOrder).toBe(true);
  });
});

describe("cec.turnOnTv (protected)", () => {
  it("returns success with CEC command when authenticated", async () => {
    const ctx = createTestContext(true);
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.cec.turnOnTv();
    
    expect(result.success).toBe(true);
    expect(result.command).toContain("on 0");
  });
});

describe("cec.turnOffTv (protected)", () => {
  it("returns success with CEC standby command when authenticated", async () => {
    const ctx = createTestContext(true);
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.cec.turnOffTv();
    
    expect(result.success).toBe(true);
    expect(result.command).toContain("standby 0");
  });
});

describe("cec.setActiveSource (protected)", () => {
  it("returns success with CEC active source command when authenticated", async () => {
    const ctx = createTestContext(true);
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.cec.setActiveSource();
    
    expect(result.success).toBe(true);
    expect(result.command).toContain("as");
  });
});

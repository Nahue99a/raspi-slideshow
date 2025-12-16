import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the database functions
vi.mock("./db", () => ({
  getAllMediaFiles: vi.fn().mockResolvedValue([]),
  getActiveMediaFiles: vi.fn().mockResolvedValue([]),
  getMediaFileById: vi.fn(),
  createMediaFile: vi.fn(),
  updateMediaFile: vi.fn(),
  deleteMediaFile: vi.fn(),
  getLatestMediaFile: vi.fn(),
  getMediaFilesAfterTimestamp: vi.fn(),
  getSlideshowSettings: vi.fn().mockResolvedValue({
    id: 1,
    defaultPhotoDuration: 5,
    autoStartOnNewContent: true,
    cecTurnOnTv: true,
    transitionEffect: "fade",
    shuffleOrder: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  updateSlideshowSettings: vi.fn(),
}));

// Mock storage
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ url: "https://example.com/test.jpg", key: "test-key" }),
}));

function createTestContext(cookieHeader?: string): TrpcContext {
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

describe("admin.verifyCredentials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Set environment variables for testing
    process.env.ADMIN_USERNAME = "testadmin";
    process.env.ADMIN_PASSWORD = "testpass123";
  });

  it("returns valid=true for correct credentials", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.admin.verifyCredentials({
      username: "testadmin",
      password: "testpass123",
    });
    
    expect(result.valid).toBe(true);
  });

  it("returns valid=false for incorrect username", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.admin.verifyCredentials({
      username: "wronguser",
      password: "testpass123",
    });
    
    expect(result.valid).toBe(false);
  });

  it("returns valid=false for incorrect password", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.admin.verifyCredentials({
      username: "testadmin",
      password: "wrongpassword",
    });
    
    expect(result.valid).toBe(false);
  });
});

describe("admin.login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_USERNAME = "testadmin";
    process.env.ADMIN_PASSWORD = "testpass123";
  });

  it("sets cookie and returns success for correct credentials", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.admin.login({
      username: "testadmin",
      password: "testpass123",
    });
    
    expect(result.success).toBe(true);
    expect(ctx.res.cookie).toHaveBeenCalled();
  });

  it("throws UNAUTHORIZED for incorrect credentials", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    await expect(
      caller.admin.login({
        username: "wronguser",
        password: "wrongpass",
      })
    ).rejects.toThrow("Usuario o contraseña incorrectos");
  });
});

describe("admin.isLoggedIn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_USERNAME = "testadmin";
    process.env.ADMIN_PASSWORD = "testpass123";
  });

  it("returns isLoggedIn=false without cookie", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.admin.isLoggedIn();
    
    expect(result.isLoggedIn).toBe(false);
  });

  it("returns isLoggedIn=true with valid session cookie", async () => {
    const sessionToken = Buffer.from("testadmin:testpass123").toString("base64");
    const ctx = createTestContext(`raspi_slideshow_admin=${sessionToken}`);
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.admin.isLoggedIn();
    
    expect(result.isLoggedIn).toBe(true);
  });

  it("returns isLoggedIn=false with invalid session cookie", async () => {
    const ctx = createTestContext("raspi_slideshow_admin=invalidtoken");
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.admin.isLoggedIn();
    
    expect(result.isLoggedIn).toBe(false);
  });
});

describe("protected endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_USERNAME = "testadmin";
    process.env.ADMIN_PASSWORD = "testpass123";
  });

  it("media.upload throws UNAUTHORIZED without login", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    await expect(
      caller.media.upload({
        filename: "test.jpg",
        fileType: "photo",
        mimeType: "image/jpeg",
        fileData: "base64data",
      })
    ).rejects.toThrow("Debes iniciar sesión");
  });

  it("media.delete throws UNAUTHORIZED without login", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    await expect(
      caller.media.delete({ id: 1 })
    ).rejects.toThrow("Debes iniciar sesión");
  });

  it("settings.update throws UNAUTHORIZED without login", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    await expect(
      caller.settings.update({ defaultPhotoDuration: 10 })
    ).rejects.toThrow("Debes iniciar sesión");
  });

  it("cec.turnOnTv throws UNAUTHORIZED without login", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    await expect(
      caller.cec.turnOnTv()
    ).rejects.toThrow("Debes iniciar sesión");
  });
});

describe("public endpoints remain accessible", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("media.list is accessible without login", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.media.list();
    
    expect(Array.isArray(result)).toBe(true);
  });

  it("media.listActive is accessible without login", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.media.listActive();
    
    expect(Array.isArray(result)).toBe(true);
  });

  it("settings.get is accessible without login", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);
    
    const result = await caller.settings.get();
    
    expect(result).toHaveProperty("defaultPhotoDuration");
  });
});

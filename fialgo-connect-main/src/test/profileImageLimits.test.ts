import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  MAX_AVATAR_FILE_BYTES,
  MAX_COVER_FILE_BYTES,
  PROFILE_IMAGE_POLICIES,
  getProfileStorageObjectPath,
  validateProfileImageFile,
  withCacheBuster,
} from "@/utils/profileImageLimits";

describe("Profile DP & Cover upload limits", () => {
  it("enforces 2 MB limit on avatar (DP) uploads", () => {
    expect(MAX_AVATAR_FILE_BYTES).toBe(2 * 1024 * 1024);

    const exactOk = validateProfileImageFile(
      { type: "image/jpeg", size: MAX_AVATAR_FILE_BYTES, name: "dp.jpg" },
      "avatar"
    );
    expect(exactOk.ok).toBe(true);

    const oversized = validateProfileImageFile(
      { type: "image/png", size: MAX_AVATAR_FILE_BYTES + 1, name: "dp.png" },
      "avatar"
    );
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.error).toContain("2 MB");
    }
  });

  it("enforces 5 MB limit on cover banner uploads", () => {
    expect(MAX_COVER_FILE_BYTES).toBe(5 * 1024 * 1024);

    const exactOk = validateProfileImageFile(
      { type: "image/webp", size: MAX_COVER_FILE_BYTES, name: "cover.webp" },
      "banner"
    );
    expect(exactOk.ok).toBe(true);

    const oversized = validateProfileImageFile(
      { type: "image/jpeg", size: MAX_COVER_FILE_BYTES + 1, name: "cover.jpg" },
      "banner"
    );
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.error).toContain("5 MB");
    }
  });

  it("rejects non-image files, empty files, and SVGs", () => {
    expect(validateProfileImageFile(null, "avatar").ok).toBe(false);
    expect(validateProfileImageFile({ type: "image/jpeg", size: 0, name: "empty.jpg" }, "avatar").ok).toBe(false);
    expect(validateProfileImageFile({ type: "application/pdf", size: 1024, name: "doc.pdf" }, "banner").ok).toBe(false);
    expect(validateProfileImageFile({ type: "video/mp4", size: 1024, name: "clip.mp4" }, "banner").ok).toBe(false);
    expect(validateProfileImageFile({ type: "image/svg+xml", size: 1024, name: "icon.svg" }, "avatar").ok).toBe(false);
  });

  it("uses deterministic overwrite storage paths with cache-busting query params", () => {
    expect(getProfileStorageObjectPath("user-123", "avatar")).toBe("user-123/avatar.jpg");
    expect(getProfileStorageObjectPath("user-123", "banner")).toBe("user-123/banner.jpg");
    expect(PROFILE_IMAGE_POLICIES.avatar.maxStoredBytes).toBeLessThanOrEqual(400 * 1024);
    expect(PROFILE_IMAGE_POLICIES.banner.maxStoredBytes).toBeLessThanOrEqual(900 * 1024);

    expect(withCacheBuster("https://example.supabase.co/storage/v1/object/public/avatars/u/avatar.jpg", 1700)).toBe(
      "https://example.supabase.co/storage/v1/object/public/avatars/u/avatar.jpg?t=1700"
    );
  });

  it("wires DP and Cover validation into Settings.tsx and ShareProfileModal.tsx without base64 DB fallback", () => {
    const settingsSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/Settings.tsx"), "utf8");
    expect(settingsSrc).toContain("validateProfileImageFile");
    expect(settingsSrc).toContain("compressProfileImageToJpeg");
    expect(settingsSrc).toContain("getProfileStorageObjectPath");
    expect(settingsSrc).not.toContain("${user.id}/${kind}-${Date.now()}");
    expect(settingsSrc).not.toContain("using compressed data URL");

    const shareSrc = fs.readFileSync(path.resolve(process.cwd(), "src/components/ShareProfileModal.tsx"), "utf8");
    expect(shareSrc).toContain("validateProfileImageFile");
    expect(shareSrc).toContain("compressProfileImageToJpeg");
  });
});

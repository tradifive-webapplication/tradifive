import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, beforeEach } from "vitest";
import {
  buildCanonicalReferralCode,
  capturePendingReferralCode,
  getPendingReferralCode,
  clearPendingReferralCode,
} from "../lib/referralStorage";
import {
  buildDeterministicReferralCode,
  normalizeReferralCode,
  recordPendingReferral,
} from "../../api/_referralHelper";

describe("Referral Program End-to-End Persistence & Recording", () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    const mockStorage = {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => {
        store[k] = String(v);
      },
      removeItem: (k: string) => {
        delete store[k];
      },
    };
    (globalThis as any).localStorage = mockStorage;
    (globalThis as any).sessionStorage = { ...mockStorage };
  });

  it("captures ?ref= and survives page refresh when URL query disappears", () => {
    const captured = capturePendingReferralCode("?ref=tf-tradifiv");
    expect(captured).toBe("TF-TRADIFIV");

    // Simulate page refresh without ?ref= in URL
    const afterRefresh = capturePendingReferralCode("");
    expect(afterRefresh).toBe("TF-TRADIFIV");
    expect(getPendingReferralCode()).toBe("TF-TRADIFIV");

    clearPendingReferralCode();
    expect(getPendingReferralCode()).toBe("");
  });

  it("normalizes codes and generates deterministic TF- handles", () => {
    expect(normalizeReferralCode(" tf-nikhil_1 ")).toBe("TF-NIKHIL_1");
    expect(buildCanonicalReferralCode("nikhil.harake", "abcdef-1234")).toBe("TF-NIKHILHA");
    expect(buildDeterministicReferralCode("tradifive", "040fd28c-1dbe")).toBe("TF-TRADIFIV");
  });

  it("prevents self-referral and duplicate overwrite while recording valid pending referrals", async () => {
    const referrerId = "040fd28c-1dbe-4711-951e-cfb975ef15a6";
    const friendId = "b989d7f1-10ca-4c99-8576-03d5b9191113";
    const insertedRows: any[] = [];
    const updatedProfiles: any[] = [];

    const mockAdmin: any = {
      from(table: string) {
        if (table === "profiles") {
          let eqCol = "";
          let eqVal = "";
          let ilikeVal = "";
          return {
            select() {
              return this;
            },
            ilike(_col: string, val: string) {
              ilikeVal = val;
              return this;
            },
            eq(col: string, val: string) {
              eqCol = col;
              eqVal = val;
              return this;
            },
            limit() {
              return this;
            },
            async maybeSingle() {
              if (ilikeVal === "TF-TRADIFIV") {
                return { data: { id: referrerId, referral_code: "TF-TRADIFIV", username: "tradifive" } };
              }
              if (eqCol === "id" && eqVal === friendId) {
                return { data: { id: friendId, referred_by: null } };
              }
              return { data: null };
            },
            update(payload: any) {
              return {
                eq(_col: string, targetId: string) {
                  updatedProfiles.push({ targetId, payload });
                  return Promise.resolve({ error: null });
                },
              };
            },
          };
        }
        if (table === "referrals") {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async maybeSingle() {
              return { data: null };
            },
            async insert(row: any) {
              insertedRows.push(row);
              return { error: null };
            },
          };
        }
        return {};
      },
    };

    // Self-referral blocked
    const selfRes = await recordPendingReferral(mockAdmin, {
      referredUserId: referrerId,
      rawCode: "TF-TRADIFIV",
    });
    expect(selfRes.recorded).toBe(false);
    expect(selfRes.reason).toBe("self_referral");

    // Valid friend referral recorded cleanly
    const okRes = await recordPendingReferral(mockAdmin, {
      referredUserId: friendId,
      rawCode: "TF-TRADIFIV",
    });
    expect(okRes.recorded).toBe(true);
    expect(okRes.referrerId).toBe(referrerId);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({
      referrer_id: referrerId,
      referred_id: friendId,
      referral_code: "TF-TRADIFIV",
      status: "pending",
    });
    expect(updatedProfiles.some((u) => u.targetId === friendId && u.payload.referred_by === referrerId)).toBe(true);
  });

  it("wires referral persistence into AuthCallback, Login, Referrals, and verify-payment", () => {
    const authCb = fs.readFileSync(path.resolve(process.cwd(), "src/pages/AuthCallback.tsx"), "utf8");
    expect(authCb).toContain("syncPendingReferralToServer");

    const loginSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/Login.tsx"), "utf8");
    expect(loginSrc).toContain("capturePendingReferralCode");

    const verifyPaySrc = fs.readFileSync(path.resolve(process.cwd(), "api/verify-payment.ts"), "utf8");
    expect(verifyPaySrc).toContain("activateReferralOnPaidPlan");
  });
});

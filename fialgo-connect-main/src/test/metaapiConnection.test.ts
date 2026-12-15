// @vitest-environment node
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import deployHandler, {
  extractBrokerDisplayName,
  resolveMt5SlotLimit,
} from "../../api/deploy-metaapi";
import syncHandler, { formatMetaApiSyncError } from "../../api/sync-metaapi";

function makeMockRes() {
  return {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as any,
    setHeader(k: string, v: string) {
      this.headers[k] = v;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
    end(payload?: any) {
      if (payload !== undefined) {
        try {
          this.body = JSON.parse(String(payload));
        } catch {
          this.body = payload;
        }
      }
      return this;
    },
  };
}

describe("MetaAPI connection, Cloud G2 cost controls & Vercel limits", () => {
  it("enforces per-tier MT5 slot limits and normalizes broker names", () => {
    expect(resolveMt5SlotLimit("starter")).toBe(0);
    expect(resolveMt5SlotLimit("free")).toBe(0);
    expect(resolveMt5SlotLimit("pro")).toBe(1);
    expect(resolveMt5SlotLimit("elite")).toBe(3);

    expect(extractBrokerDisplayName("Exness-MT5Real9")).toBe("Exness");
    expect(extractBrokerDisplayName("ICMarketsSC-MT5-2")).toBe("ICMarketsSC");
    expect(extractBrokerDisplayName("")).toBe("MT5");
  });

  it("uses cost-efficient cloud-g2 instead of cloud-g1 and respects Hobby 12-function limit", () => {
    const deploySrc = fs.readFileSync(path.resolve(process.cwd(), "api/deploy-metaapi.ts"), "utf8");
    const edgeSrc = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/functions/deploy-metaapi-account/index.ts"),
      "utf8"
    );

    expect(deploySrc).toContain("type: 'cloud-g2'");
    expect(deploySrc).not.toContain("type: 'cloud-g1'");
    expect(edgeSrc).toContain("type: 'cloud-g2'");
    expect(edgeSrc).not.toContain("type: 'cloud-g1'");

    const apiTopLevelFunctions = fs
      .readdirSync(path.resolve(process.cwd(), "api"))
      .filter((name) => name.endsWith(".ts") && !name.startsWith("_"));
    expect(apiTopLevelFunctions.length).toBeLessThanOrEqual(12);

    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8")
    );
    expect(vercelConfig.crons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "/api/sync-metaapi?action=auto_sleep",
        }),
      ])
    );
  });

  it("rejects unauthenticated requests to /api/deploy-metaapi and cron auto_sleep", async () => {
    const prevTok = process.env.META_API_TOKEN;
    process.env.META_API_TOKEN = "test_metaapi_token";

    try {
      const deployRes = makeMockRes();
      await deployHandler(
        { method: "POST", headers: {}, body: { action: "disconnect" } },
        deployRes
      );
      expect(deployRes.statusCode).toBe(401);

      const cronRes = makeMockRes();
      await syncHandler(
        { method: "GET", headers: {}, query: { action: "auto_sleep" } },
        cronRes
      );
      expect(cronRes.statusCode).toBe(401);

      const spoofedCronRes = makeMockRes();
      await syncHandler(
        { method: "GET", headers: { "x-vercel-cron": "1" }, query: { action: "auto_sleep" } },
        spoofedCronRes
      );
      expect(spoofedCronRes.statusCode).toBe(401);
    } finally {
      if (prevTok === undefined) delete process.env.META_API_TOKEN;
      else process.env.META_API_TOKEN = prevTok;
    }
  });

  it("avoids invalid schema columns, deduplicates concurrent syncs, and cleans duplicate tickets", () => {
    const syncApiSrc = fs.readFileSync(path.resolve(process.cwd(), "api/sync-metaapi.ts"), "utf8");
    const syncClientSrc = fs.readFileSync(path.resolve(process.cwd(), "src/lib/metaapiSync.ts"), "utf8");
    const settingsSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/Settings.tsx"), "utf8");

    expect(syncApiSrc).not.toContain("broker_balance");
    expect(syncApiSrc).not.toContain("broker_equity");
    expect(syncApiSrc).toContain("dedupedByTicket");
    expect(syncApiSrc).toContain("duplicateIdsToDelete");
    expect(syncApiSrc).toContain("inFlightUserSyncs");
    expect(syncApiSrc).not.toMatch(/from\(['"]trades['"]\)(?:(?!\.from\()[\s\S]){0,160}created_at/);

    const profileSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/Profile.tsx"), "utf8");
    expect(profileSrc).not.toMatch(/from\(['"]trades['"]\)[\s\S]{0,160}created_at/);
    expect(syncApiSrc).not.toContain(".in('ticket', tickets)");
    expect(formatMetaApiSyncError(403, { error: "ForbiddenError", message: "To allow trading account deployment please top up your account." }, "fallback")).toContain("top-up");

    expect(settingsSrc).not.toMatch(/from\(['"]trades['"]\)(?:(?!\.from\()[\s\S]){0,160}created_at/);
    expect(syncClientSrc).toContain("inFlightSyncByUser");
    expect(syncClientSrc).toContain("maxAttempts ?? 12");
  });

  it("syncs MetaAPI balance cashflows, hides Connect broker when plan limit is reached, and removes Close All", () => {
    const syncApiSrc = fs.readFileSync(path.resolve(process.cwd(), "api/sync-metaapi.ts"), "utf8");
    const dashboardSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/Dashboard.tsx"), "utf8");
    const tradesTableSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/journal/JournalTradesTable.tsx"),
      "utf8"
    );

    expect(syncApiSrc).toContain("DEAL_TYPE_BALANCE");
    expect(syncApiSrc).toContain("metaapi_cashflow");
    expect(syncApiSrc).toContain("enforceRiskGuardOnPositions");
    expect(syncApiSrc).toContain("POSITION_CLOSE_ID");
    expect(syncApiSrc).toContain("MAX_LOT_EXCEEDED");
    expect(dashboardSrc).toContain("hasReachedBrokerLimit");
    expect(tradesTableSrc).not.toContain("Close All");
  });
});

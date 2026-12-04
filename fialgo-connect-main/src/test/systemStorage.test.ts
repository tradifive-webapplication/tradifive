import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, afterEach } from "vitest";
import { collectSystemStorageSnapshot } from "../../api/_systemStorageHelper";

describe("Admin System Storage & Quotas telemetry", () => {
  const originalFetch = global.fetch;
  const originalMetaToken = process.env.META_API_TOKEN;

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalMetaToken === undefined) {
      delete process.env.META_API_TOKEN;
    } else {
      process.env.META_API_TOKEN = originalMetaToken;
    }
    vi.restoreAllMocks();
  });

  it("aggregates Supabase bucket bytes, table counts, story base64 bloat, and MetaAPI remaining quotas", async () => {
    process.env.META_API_TOKEN = "test-meta-token";

    global.fetch = vi.fn(async (url: any) => {
      const urlStr = String(url);
      if (urlStr.endsWith("/users/current/accounts")) {
        return new Response(
          JSON.stringify([
            {
              _id: "m-1",
              name: "Tradifive-1001",
              login: "1001",
              server: "Vantage-Live",
              state: "DEPLOYED",
              connectionStatus: "CONNECTED",
              type: "cloud-g2",
              region: "vint-hill",
            },
            {
              _id: "m-2",
              name: "Tradifive-1002",
              login: "1002",
              server: "Exness-MT5",
              state: "UNDEPLOYED",
              connectionStatus: "DISCONNECTED",
              type: "cloud-g2",
              region: "vint-hill",
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (urlStr.endsWith("/users/current/quotas")) {
        return new Response(
          JSON.stringify([
            {
              region: "vint-hill",
              maxAccounts: { quota: 50, usageInPercents: 4 },
              maxDeployedG2Accounts: { quota: 25, usageInPercents: 4 },
              maxDeployedG1Accounts: { quota: 10, usageInPercents: 0 },
              maxDeployedCopyFactoryAccounts: { quota: 5, usageInPercents: 0 },
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    }) as any;

    const fakeAdmin: any = {
      from: (table: string) => {
        const counts: Record<string, number> = {
          profiles: 12,
          trades: 45,
          mt5_accounts: 3,
          social_posts: 8,
          social_post_comments: 14,
          notifications: 20,
          ai_chat_messages: 9,
        };
        const baseQuery: any = {
          select: (_cols: string, opts?: any) => {
            if (opts?.head) {
              const chain: any = {
                eq: () => Promise.resolve({ count: 2, error: null }),
                ilike: () => Promise.resolve({ count: 1, error: null }),
                then: (resolve: any) => resolve({ count: counts[table] ?? 0, error: null }),
              };
              return chain;
            }
            return {
              eq: () => ({
                ilike: () => ({
                  limit: () =>
                    Promise.resolve({
                      data: [{ media_url: "data:image/jpeg;base64,ABCD" }],
                      error: null,
                    }),
                }),
              }),
            };
          },
        };
        return baseQuery;
      },
      rpc: async () => ({ data: { active_connections: 4 }, error: null }),
      storage: {
        listBuckets: async () => ({
          data: [
            { id: "avatars", name: "avatars", public: true },
            { id: "attachments", name: "attachments", public: true },
          ],
          error: null,
        }),
        from: (bucketId: string) => ({
          list: async (prefix: string) => {
            if (bucketId === "avatars" && prefix === "") {
              return { data: [{ name: "user-1" }], error: null };
            }
            if (bucketId === "avatars" && prefix === "user-1") {
              return {
                data: [
                  { id: "f1", name: "avatar.jpg", metadata: { size: 40_000 } },
                  { id: "f2", name: "banner.jpg", metadata: { size: 120_000 } },
                ],
                error: null,
              };
            }
            if (bucketId === "attachments" && prefix === "") {
              return {
                data: [{ id: "f3", name: "post.png", metadata: { size: 300_000 } }],
                error: null,
              };
            }
            return { data: [], error: null };
          },
        }),
      },
    };

    const snap = await collectSystemStorageSnapshot(fakeAdmin);

    expect(snap.activeDbConnections).toBe(4);
    expect(snap.supabase.storage.totalBytes).toBe(460_000);
    expect(snap.supabase.storage.totalFiles).toBe(3);
    expect(snap.supabase.storage.buckets[0].name).toBe("attachments");
    expect(snap.supabase.database.tables.profiles).toBe(12);
    expect(snap.supabase.database.storyBase64Count).toBe(1);
    expect(snap.supabase.database.storyBase64Bytes).toBe("data:image/jpeg;base64,ABCD".length);

    expect(snap.metaApi.configured).toBe(true);
    expect(snap.metaApi.reachable).toBe(true);
    expect(snap.metaApi.totalAccounts).toBe(2);
    expect(snap.metaApi.deployedCount).toBe(1);
    expect(snap.metaApi.undeployedCount).toBe(1);
    expect(snap.metaApi.connectedCount).toBe(1);
    expect(snap.metaApi.primarySummary.maxAccounts?.used).toBe(2);
    expect(snap.metaApi.primarySummary.maxAccounts?.remaining).toBe(48);
    expect(snap.metaApi.primarySummary.maxDeployedG2Accounts?.used).toBe(1);
    expect(snap.metaApi.primarySummary.maxDeployedG2Accounts?.remaining).toBe(24);
  });

  it("wires SystemStatusPage to live system-storage API without mock Math.sin telemetry", () => {
    const pageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "admin-app/src/pages/SystemStatusPage.tsx"),
      "utf8"
    );
    expect(pageSrc).toContain("action=system-storage");
    expect(pageSrc).not.toContain("Math.sin");

    const alertsSrc = fs.readFileSync(path.resolve(process.cwd(), "api/alerts.ts"), "utf8");
    expect(alertsSrc).toContain("system-storage");
    expect(alertsSrc).toContain("admin_profiles");
  });
});

import { supabase } from "./supabase";

export type AlertCategory = "trade" | "risk" | "ai_coach" | "announcements" | "community";

export interface AlertPreferences {
  trade: boolean;
  risk: boolean;
  ai_coach: boolean;
  announcements: boolean;
  community: boolean;
}

export interface AlertChannelStatus {
  migrationPending?: boolean;
  telegramConfigured: boolean;
  botUsername: string | null;
  connectUrl: string | null;
  pushConfigured: boolean;
  vapidPublicKey: string | null;
  pushSubscriptionsCount: number;
  channel: {
    telegramVerified: boolean;
    telegramUsername: string | null;
    telegramEnabled: boolean;
    browserPushEnabled: boolean;
    alertPreferences: AlertPreferences;
    linkedAt: string | null;
    linkToken: string | null;
  };
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }
  return headers;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function getBrowserPushPermission(): NotificationPermission | "unsupported" {
  if (!isWebPushSupported()) return "unsupported";
  return Notification.permission;
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function fetchAlertChannelsStatus(): Promise<AlertChannelStatus> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/alerts?action=status", {
    method: "GET",
    headers,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Failed to load alert channel status");
  }
  return data as AlertChannelStatus;
}

export async function createTelegramConnectLink(): Promise<{
  linkToken: string;
  botUsername: string | null;
  telegramConfigured: boolean;
  connectUrl: string | null;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/alerts?action=telegram-token", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "telegram-token" }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Failed to generate Telegram connect link");
  }
  return data;
}

export async function disconnectTelegram(): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/alerts?action=telegram-disconnect", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "telegram-disconnect" }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Failed to disconnect Telegram");
  }
}

export async function updateAlertPreferences(payload: {
  telegramEnabled?: boolean;
  browserPushEnabled?: boolean;
  alertPreferences?: Partial<AlertPreferences>;
}): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/alerts?action=preferences", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "preferences", ...payload }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Failed to update alert preferences");
  }
}

export async function subscribeBrowserPush(vapidPublicKeyFromServer?: string | null): Promise<PushSubscription> {
  if (!isWebPushSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  const publicKey = (vapidPublicKeyFromServer || import.meta.env.VITE_VAPID_PUBLIC_KEY || "").trim();
  if (!publicKey) {
    throw new Error("Push notifications are not yet configured on the server.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked in your browser settings. Please allow notifications for www.tradifive.in."
        : "Notification permission was dismissed."
    );
  }

  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const applicationServerKey = urlBase64ToUint8Array(publicKey);
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as BufferSource,
    });
  }

  const headers = await getAuthHeaders();
  const res = await fetch("/api/alerts?action=push-subscribe", {
    method: "POST",
    headers,
    body: JSON.stringify({
      action: "push-subscribe",
      subscription: subscription.toJSON(),
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Failed to register push subscription");
  }

  return subscription;
}

export async function unsubscribeBrowserPush(): Promise<void> {
  const existing = await getActivePushSubscription();
  const endpoint = existing?.endpoint || "";
  if (existing) {
    await existing.unsubscribe().catch(() => {});
  }
  const headers = await getAuthHeaders();
  const res = await fetch("/api/alerts?action=push-unsubscribe", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "push-unsubscribe", endpoint }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Failed to remove push subscription");
  }
}

export async function sendTestAlert(): Promise<{ telegramSent: boolean; pushSent: number }> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/alerts?action=test", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "test" }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Failed to dispatch test alert");
  }
  return {
    telegramSent: Boolean(data.telegramSent),
    pushSent: Number(data.pushSent || 0),
  };
}

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { applyLightThemeDefault, THEME_OWNER_KEY } from "@/utils/themeTransition";

describe("Default light theme enforcement", () => {
  const store = new Map<string, string>();
  const classes = new Set<string>();
  const origLocalStorage = (globalThis as any).localStorage;
  const origDocument = (globalThis as any).document;
  const origWindow = (globalThis as any).window;

  beforeEach(() => {
    store.clear();
    classes.clear();

    (globalThis as any).localStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    (globalThis as any).document = {
      documentElement: {
        classList: {
          add: (c: string) => classes.add(c),
          remove: (c: string) => classes.delete(c),
          contains: (c: string) => classes.has(c),
        },
      },
    };

    (globalThis as any).window = {
      dispatchEvent: () => true,
    };

    if (typeof (globalThis as any).Event === "undefined") {
      (globalThis as any).Event = class Event {
        type: string;
        constructor(type: string) {
          this.type = type;
        }
      };
    }
  });

  afterEach(() => {
    (globalThis as any).localStorage = origLocalStorage;
    (globalThis as any).document = origDocument;
    (globalThis as any).window = origWindow;
  });

  it("clears stale dark class and resets theme storage to light on login", () => {
    store.set("theme", "dark");
    store.set("tradifive_user_theme", "dark");
    classes.add("dark");

    applyLightThemeDefault("user-123");

    expect(classes.has("dark")).toBe(false);
    expect(store.get("theme")).toBe("light");
    expect(store.get("tradifive_user_theme")).toBe("light");
    expect(store.get(THEME_OWNER_KEY)).toBe("user-123");
  });

  it("clears theme owner tag when reset without a userId", () => {
    store.set("theme", "dark");
    store.set(THEME_OWNER_KEY, "old-user");
    classes.add("dark");

    applyLightThemeDefault();

    expect(classes.has("dark")).toBe(false);
    expect(store.get("theme")).toBe("light");
    expect(store.get("tradifive_user_theme")).toBe("light");
    expect(store.has(THEME_OWNER_KEY)).toBe(false);
  });
});

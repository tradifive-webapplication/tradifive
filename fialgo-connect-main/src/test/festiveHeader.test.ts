import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";

describe("Slim Undulating Pure Pine & Lights Header Garland", () => {
  it("mounts FestiveHeaderDecor statically along the card seam without pointer movement", () => {
    const layoutSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/DashboardLayout.tsx"),
      "utf8"
    );
    expect(layoutSrc).toContain("FestiveHeaderDecor");
    expect(layoutSrc).toContain("<FestiveHeaderDecor />");
    expect(layoutSrc).not.toContain("headerBreeze");
    expect(layoutSrc).toContain("ChristmasSnowCanvas");
    expect(layoutSrc).toContain("ButtonSnowCap");

    const homeSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/pages/Home.tsx"),
      "utf8"
    );
    expect(homeSrc).toContain("CardSnowDrift");

    expect(
      fs.existsSync(path.resolve(process.cwd(), "public/christmas-garland-pine-wave.webp"))
    ).toBe(true);
    expect(
      fs.existsSync(path.resolve(process.cwd(), "public/christmas-garland-corner.webp"))
    ).toBe(true);

    const decorSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/FestiveHeaderDecor.tsx"),
      "utf8"
    );
    expect(decorSrc).toContain("/christmas-garland-pine-wave.webp");
    expect(decorSrc).toContain("/christmas-garland-corner.webp");
    expect(decorSrc).toContain("repeat-x");
    expect(decorSrc).toContain("auto 100%");
    expect(decorSrc).toContain("pointer-events-none");
    expect(decorSrc).toContain("prefers-reduced-motion");
    expect(decorSrc).toContain("tf-twinkle-warm");
  });
});

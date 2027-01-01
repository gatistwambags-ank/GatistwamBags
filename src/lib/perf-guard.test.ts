import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC_DIR = path.resolve(import.meta.dirname, "..");

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "test") continue;
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes(".test.")) {
      results.push(fullPath);
    }
  }
  return results;
}

function toRelative(filePath: string): string {
  return path.relative(SRC_DIR, filePath).replace(/\\/g, "/");
}

function extractImageTags(source: string): string[] {
  const tags: string[] = [];
  let cursor = 0;

  while (cursor < source.length) {
    const start = source.indexOf("<Image", cursor);
    if (start === -1) break;

    const charAfter = source[start + "<Image".length];
    if (charAfter && /[A-Za-z0-9_]/.test(charAfter)) {
      cursor = start + "<Image".length;
      continue;
    }

    let i = start + "<Image".length;
    let braceDepth = 0;
    let quote: string | null = null;
    while (i < source.length) {
      const ch = source[i];
      if (quote) {
        if (ch === "\\" && i + 1 < source.length) {
          i += 2;
          continue;
        }
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
      } else if (ch === "{") {
        braceDepth += 1;
      } else if (ch === "}") {
        braceDepth = Math.max(0, braceDepth - 1);
      } else if (ch === ">" && braceDepth === 0) {
        tags.push(source.slice(start, i + 1));
        i += 1;
        break;
      }
      i += 1;
    }
    cursor = i;
  }

  return tags;
}

describe("performance and reduced-motion guards", () => {
  const files = collectSourceFiles(SRC_DIR);

  it("scans a substantial number of source files", () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
  });

  it("disallows raw <img> elements in non-test source files", () => {
    const offenders: string[] = [];
    for (const file of files) {
      const rel = toRelative(file);
      // Email HTML template strings cannot use next/image.
      if (rel === "lib/newsletter/template.ts") continue;
      const content = fs.readFileSync(file, "utf8");
      if (/<img\b/i.test(content)) {
        offenders.push(rel);
      }
    }
    expect(offenders, `Raw <img> elements found in: ${offenders.join(", ")}`).toEqual([]);
  });

  it("requires sizes prop on every next/image <Image> that uses fill", () => {
    const offenders: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const tags = extractImageTags(content);
      for (const tag of tags) {
        const hasFill = /\bfill(?:\s|=|\/>|>|\{)/.test(tag);
        const hasSizes = /\bsizes\s*=/.test(tag);
        if (hasFill && !hasSizes) {
          offenders.push(`${toRelative(file)}: ${tag.replace(/\s+/g, " ").slice(0, 120)}`);
        }
      }
    }
    expect(offenders, `<Image fill> without sizes:\n${offenders.join("\n")}`).toEqual([]);
  });

  it("sets priority on the first hero slide image (mobile and desktop)", () => {
    const heroPath = path.join(SRC_DIR, "components", "sections", "hero-slider.tsx");
    const content = fs.readFileSync(heroPath, "utf8");
    const tags = extractImageTags(content);

    expect(tags.length).toBeGreaterThanOrEqual(2);
    for (const tag of tags) {
      expect(tag).toMatch(/\bpriority=\{isFirst\}/);
    }
    expect(content).toMatch(/const\s+isFirst\s*=\s*index\s*===\s*0/);
  });

  it("sets priority on the product gallery's first image", () => {
    const galleryPath = path.join(
      SRC_DIR,
      "components",
      "shop",
      "product-detail",
      "product-gallery.tsx",
    );
    const content = fs.readFileSync(galleryPath, "utf8");
    const tags = extractImageTags(content);

    expect(tags.length).toBeGreaterThanOrEqual(1);
    expect(tags[0]).toMatch(/\bpriority=\{index\s*===\s*0\}/);
  });

  it("loads Google fonts in layout.tsx with display: swap", () => {
    const layoutPath = path.join(SRC_DIR, "app", "layout.tsx");
    const content = fs.readFileSync(layoutPath, "utf8");
    const swapMatches = content.match(/display\s*:\s*["']swap["']/g) ?? [];

    expect(swapMatches.length).toBeGreaterThanOrEqual(2);
  });

  it("guards animate-pulse, animate-spin, and scroll-smooth with reduced-motion handling", () => {
    const offenders: string[] = [];
    const motionClassPattern = /\b(animate-pulse|animate-spin|scroll-smooth)\b/;

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      if (!motionClassPattern.test(content)) continue;

      const hasReducedMotion =
        content.includes("motion-reduce:") || content.includes("usePrefersReducedMotion");
      if (!hasReducedMotion) {
        offenders.push(toRelative(file));
      }
    }

    expect(
      offenders,
      `Motion utilities without motion-reduce: or usePrefersReducedMotion:\n${offenders.join("\n")}`,
    ).toEqual([]);
  });
});

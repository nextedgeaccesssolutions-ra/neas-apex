import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");

describe("Cloudflare production configuration", () => {
  it("points the production health monitor at the live Cloudflare Worker", () => {
    const workflow = read(".github/workflows/autofix.yml");
    expect(workflow).toContain(
      'PROD_URL: "https://neas-apex.nextedgeaccesssolutions.workers.dev"',
    );
    expect(workflow).not.toContain("VERCEL_PROTECTION_BYPASS");
    expect(workflow).not.toContain(
      "neas-apex-nextedgeaccesssolutions-neas.vercel.app",
    );
  });

  it("gives Cloudflare-specific guidance when the Gemini secret is missing", () => {
    const route = read("app/api/ai/chat/route.ts");
    expect(route).toContain("GEMINI_API_KEY");
    expect(route).toContain("Cloudflare Worker secret");
    expect(route).not.toContain("Vercel Environment Variables");
    expect(route).not.toContain("in Vercel");
  });

  it("keeps the model fallback error platform-correct", () => {
    const route = read("app/api/ai/chat/route.ts");
    expect(route).toContain("GEMINI_FAST_MODEL");
    expect(route).toContain("Cloudflare Worker environment");
    expect(route).not.toContain("Configure GEMINI_FAST_MODEL in Vercel");
  });
});

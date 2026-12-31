// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";
import { getAiServerConfig } from "@/config/env";

describe("GET /api/health and env config", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("returns 200 ok without GEMINI_API_KEY and never leaks secrets", async () => {
    delete process.env.GEMINI_API_KEY;

    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("briefready");
    expect(body.config.aiConfigured).toBe(false);
    expect(JSON.stringify(body)).not.toContain("GEMINI_API_KEY");
  });

  it("throws when getAiServerConfig is called without GEMINI_API_KEY", () => {
    delete process.env.GEMINI_API_KEY;
    expect(() => getAiServerConfig()).toThrow(/GEMINI_API_KEY/);
  });
});

import { expect, test } from "@playwright/test";

test.describe("BriefReady Phase 0 Foundation", () => {
  test("landing page renders and navigates to workspace", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: /Turn vague client requests into verified, editable project briefs/i,
      })
    ).toBeVisible();

    await page.getByRole("link", { name: /Open Workspace/i }).click();
    await expect(page).toHaveURL(/\/workspace$/);

    await expect(
      page.getByRole("heading", { name: /Client Project Request/i })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /No Brief Generated Yet/i })
    ).toBeVisible();
  });

  test("health endpoint returns 200 ok without exposing secrets", async ({
    request,
  }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);

    const json = await response.json();
    expect(json.status).toBe("ok");
    expect(json.service).toBe("briefready");
    expect(json.config).toHaveProperty("maxInputCharacters");
    expect(JSON.stringify(json)).not.toContain("GEMINI_API_KEY");
  });

  test("pages are responsive on mobile viewport without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    await page.goto("/");
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(homeOverflow).toBe(false);

    await page.goto("/workspace");
    const workspaceOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(workspaceOverflow).toBe(false);
  });
});

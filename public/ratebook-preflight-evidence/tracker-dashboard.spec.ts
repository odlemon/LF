import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const evidence = join(process.cwd(), "public", "ratebook-preflight-evidence");

test("live tracker renders all 68 requirements and filters from the canonical counts", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(`${origin}/ratebook-preflight-todo.html`);
  // Force a deterministic unfiltered baseline before taking the overview shot.
  await page.getByRole("button", { name: "All 68" }).click();
  await expect(page.getByRole("button", { name: "All 68" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".task:not(.hidden)")).toHaveCount(68);
  await expect(page.locator("#liveWork .liveItem")).toHaveCount(11);
  await expect(page.locator("#liveCounts")).toHaveText(
    "18 done · 11 in progress · 1 blocked · 38 remaining of 68",
  );
  await expect(page.locator(".task")).toHaveCount(68);
  await expect(page.locator('.task[data-status="done"]')).toHaveCount(18);
  await expect(page.locator('.task[data-status="active"]')).toHaveCount(11);
  await expect(page.locator('.task[data-status="blocked"]')).toHaveCount(1);
  await expect(page.locator('.task[data-status="remaining"]')).toHaveCount(38);

  const galleryImages = page.locator("#liveEvidence img");
  await expect(galleryImages).toHaveCount(9);
  await expect.poll(
    () => galleryImages.evaluateAll((images) => images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)),
    { timeout: 30_000 },
  ).toBe(true);

  await mkdir(evidence, { recursive: true });
  await page.screenshot({
    path: join(evidence, "tracker-overview-current-2026-11-27.png"),
    fullPage: true,
    animations: "disabled",
  });

  await page.getByRole("button", { name: "Done 18" }).click();
  await expect(page.getByRole("button", { name: "Done 18" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".task:not(.hidden)")).toHaveCount(18);
  await expect(page.locator(".task.hidden")).toHaveCount(50);
  await expect(page.locator('.task:not(.hidden)[data-status="done"]')).toHaveCount(18);
  await page.screenshot({
    path: join(evidence, "tracker-done-filter-current-2026-11-27.png"),
    fullPage: true,
    animations: "disabled",
  });

  await page.getByRole("button", { name: "All 68" }).click();
  await expect(page.locator(".task:not(.hidden)")).toHaveCount(68);
});

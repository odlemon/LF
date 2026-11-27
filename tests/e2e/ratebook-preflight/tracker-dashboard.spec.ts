import { expect, test } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const evidence = join(process.cwd(), "public", "ratebook-preflight-evidence");

test("live tracker renders every requirement and filters from the canonical counts", async ({ page }) => {
  test.setTimeout(90_000);
  const progress = JSON.parse(await readFile(join(process.cwd(), "public", "ratebook-preflight-progress.json"), "utf8"));
  const { done, active, blocked, remaining, total } = progress.counts;
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(`${origin}/ratebook-preflight-todo.html`);
  await expect(page.locator("#productStateSummary")).toContainText("e-billing-only coverage queue");
  await expect(page.locator("#productStateSummary")).toContainText("Authenticated PostgreSQL-to-browser acceptance");
  await expect(page.locator("#productStateSummary")).toContainText("Scheduled closure occurs only within the guideline effective period");
  // Force a deterministic unfiltered baseline before taking the overview shot.
  await page.getByRole("button", { name: `All ${total}` }).click();
  await expect(page.getByRole("button", { name: `All ${total}` })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".task:not(.hidden)")).toHaveCount(total);
  await expect(page.locator("#liveWork .liveItem")).toHaveCount(11);
  await expect(page.locator("#liveCounts")).toHaveText(
    `${done} done · ${active} in progress · ${blocked} blocked · ${remaining} remaining of ${total}`,
  );
  await expect(page.locator(".task")).toHaveCount(total);
  await expect(page.locator('.task[data-status="done"]')).toHaveCount(done);
  await expect(page.locator('.task[data-status="active"]')).toHaveCount(active);
  await expect(page.locator('.task[data-status="blocked"]')).toHaveCount(blocked);
  await expect(page.locator('.task[data-status="remaining"]')).toHaveCount(remaining);

  const galleryImages = page.locator("#liveEvidence img");
  await expect(galleryImages).toHaveCount(15);
  await expect(galleryImages.first()).toBeVisible();
  await expect.poll(
    () => galleryImages.first().evaluate((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0),
    { timeout: 10_000 },
  ).toBe(true);

  await mkdir(evidence, { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({
    path: join(evidence, "tracker-overview-storage-verified-2026-11-27.png"),
    animations: "disabled",
  });

  await page.getByRole("button", { name: `Done ${done}` }).click();
  await expect(page.getByRole("button", { name: `Done ${done}` })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".task:not(.hidden)")).toHaveCount(done);
  await expect(page.locator(".task.hidden")).toHaveCount(total - done);
  await expect(page.locator('.task:not(.hidden)[data-status="done"]')).toHaveCount(done);
  await page.screenshot({
    path: join(evidence, "tracker-done-filter-storage-verified-2026-11-27.png"),
    animations: "disabled",
  });

  await page.getByRole("button", { name: `All ${total}` }).click();
  await expect(page.locator(".task:not(.hidden)")).toHaveCount(total);
});


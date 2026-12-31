import type { Page } from "@playwright/test";
import { expect, openInbox, test } from "./test";

const MAC_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

async function openGuide(page: Page, label: string) {
  await page.getByRole("button", { name: "Open navigation" }).click();
  const sidebar = page.locator('[data-slot="sidebar"][data-mobile]');
  await expect(sidebar).toBeVisible();
  await page.waitForFunction(() => history.state?.layer);
  await sidebar.getByRole("button", { name: label }).click();
  await expect(sidebar).toHaveCount(0);
}

test("the phone sidebar explains how to add the app and back closes it", async ({
  page,
  mail,
  browserName,
}) => {
  test.skip(browserName !== "webkit", "Uses the iPhone profile");
  await openInbox(page, mail);
  const entries = await page.evaluate(() => history.length);
  const guide = page.getByRole("dialog", { name: "Add to Home Screen" });
  for (let round = 0; round < 3; round += 1) {
    await openGuide(page, "Add to Home Screen");
    await page.waitForTimeout(300);
    await expect(guide.getByRole("listitem")).toHaveCount(3);
    await page.goBack();
    await expect(guide).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\/messages$/);
  }
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);
});

test.describe("Safari on a Mac", () => {
  test.use({
    userAgent: MAC_SAFARI,
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
  });

  test("the sidebar offers the Dock, expanded and collapsed", async ({
    page,
    mail,
    browserName,
  }) => {
    test.skip(browserName !== "webkit", "Uses the Safari engine");
    await openInbox(page, mail);
    const entry = page.getByRole("button", { name: "Add to Dock" });
    await expect(entry).toBeVisible();
    await page.getByRole("button", { name: "Collapse sidebar" }).first().click();
    await entry.click();
    await expect(page.getByRole("dialog", { name: "Add to Dock" })).toBeVisible();
  });
});

test("Chrome opens its own install prompt once", async ({ page, mail, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium offers an install prompt");
  await openInbox(page, mail);
  await page.evaluate(() => {
    Object.assign(window, { prompts: 0 });
    const request = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => {
        Object.assign(window, { prompts: Reflect.get(window, "prompts") + 1 });
      },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    dispatchEvent(request);
  });
  const entry = page.getByRole("button", { name: "Install app" });
  await entry.click();
  await expect(entry).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, "prompts"))).toBe(1);
});

test("an installed window has no install entry", async ({ page, mail }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: true });
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await openInbox(page, mail);
  await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Install app|Add to/ })).toHaveCount(0);
});

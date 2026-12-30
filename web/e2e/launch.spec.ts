import { controlled, expect, FIRST_SUBJECT, openInbox, test } from "./test";

test("the first launch asks for the inbox once and reaches it early", async ({ page, mail }) => {
  await openInbox(page, mail);
  await page.waitForTimeout(4000);
  expect(mail.requests("GET", /\/api\/mailbox\/messages\?/).map((entry) => entry.path)).toEqual([
    "/dashboard/api/mailbox/messages?view=focus&direction=inbound",
  ]);
  await expect(page.getByText(FIRST_SUBJECT).first()).toBeVisible();
});

test("the protected manifest is readable on the second visit", async ({
  page,
  mail,
  browserName,
}) => {
  test.skip(browserName !== "webkit", "Chromium requests the manifest only while installing");
  await openInbox(page, mail);
  await controlled(page);
  await page.reload();
  await expect
    .poll(() =>
      mail
        .requests("GET", /\/manifest\.webmanifest$/)
        .some((entry) => /CF_Authorization/.test(entry.headers.cookie ?? "")),
    )
    .toBe(true);
});

test("the inbox does not shift when secondary data arrives", async ({
  page,
  mail,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Layout shift entries are only reported by Chromium");
  mail.delayed = /\/(glance|counts|drafts|me)$/;
  await page.addInitScript(() => {
    Object.assign(window, { shift: 0 });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const { value } = entry as PerformanceEntry & { value: number };
        Object.assign(window, { shift: Reflect.get(window, "shift") + value });
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  for (const width of [390, 1350]) {
    await page.setViewportSize({ width, height: 900 });
    await openInbox(page, mail);
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => Reflect.get(window, "shift"))).toBeLessThan(0.01);
  }
});

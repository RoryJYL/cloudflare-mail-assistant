import { expect, FIRST_SUBJECT, openInbox, test } from "./test";

const VIEWPORTS = [
  [320, 568],
  [375, 812],
  [390, 844],
  [430, 932],
  [568, 320],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const;
const ROUTES = [
  "/dashboard/",
  "/dashboard/messages",
  "/dashboard/messages?compose=1",
  "/dashboard/messages?id=00000000-0000-4000-8000-000000000000",
  "/dashboard/glance",
  "/dashboard/sent",
  "/dashboard/settings",
];

for (const route of ROUTES) {
  test(`every supported viewport fits ${route}`, async ({ page, mail }) => {
    await page.goto(`${mail.origin}${route}`);
    await expect(page.locator("main")).not.toBeEmpty();
    if (/compose|id=/.test(route)) await expect(page.getByRole("dialog")).toBeVisible();
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      const clipped = () =>
        page.evaluate(() => {
          const scope = document.querySelector('[role="dialog"]') ?? document;
          const outside = [...scope.querySelectorAll("button, a[href], input")].filter(
            (element) => {
              const box = element.getBoundingClientRect();
              return (
                box.width > 0 &&
                element.checkVisibility() &&
                (box.left < -1 || box.right > innerWidth + 1)
              );
            },
          );
          const root = document.documentElement;
          return outside.length + Math.max(0, root.scrollWidth - root.clientWidth);
        });
      await expect.poll(clipped, { message: `${width}x${height}` }).toBe(0);
    }
  });
}

test("content and dialogs stay inside the device safe area", async ({
  page,
  mail,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Safe area emulation requires the DevTools protocol");
  const devtools = await context.newCDPSession(page);
  await devtools.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: 59, bottom: 34, left: 0, right: 0 },
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await openInbox(page, mail);
  const expectInside = async (selector: string) => {
    const box = await page.locator(selector).boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual(59);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844 - 34);
  };
  await expectInside("[data-dashboard-header]");
  await page.getByRole("button", { name: /Account menu/ }).click();
  await expectInside('[role="menu"]');
  await page.keyboard.press("Escape");
  await page.getByText(FIRST_SUBJECT).first().click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Reply" })).toBeVisible();
  await expect.poll(async () => (await page.getByRole("dialog").boundingBox())?.x).toBeLessThan(14);
  await expectInside('[role="dialog"]');
});

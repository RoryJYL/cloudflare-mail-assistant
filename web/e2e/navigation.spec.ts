import { compose, expect, FIRST_SUBJECT, openInbox, test } from "./test";

test("back closes the editor first and asks before discarding", async ({ page, mail }) => {
  await openInbox(page, mail);
  const editor = await compose(page, "");
  await page.goBack();
  await expect(editor).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard\/messages$/);

  await compose(page, "Keep me");
  await page.goBack();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(editor.getByLabel(/^Subject/)).toHaveValue("Keep me");
});

test("closing a message leaves no extra history entry", async ({ page, mail }) => {
  await openInbox(page, mail);
  const entries = await page.evaluate(() => history.length);
  for (let round = 0; round < 3; round += 1) {
    await page.getByText(FIRST_SUBJECT).first().click();
    const reader = page.getByRole("dialog");
    await expect(reader).toBeVisible();
    await expect(page).toHaveURL(/id=/);
    await reader.getByRole("button", { name: "Close" }).click();
    await expect(reader).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\/messages$/);
  }
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);
});

test("a message address opened directly closes to the mailbox", async ({ page, mail }) => {
  await openInbox(
    page,
    mail,
    "/dashboard/messages?view=all&id=00000000-0000-4000-8000-000000000003",
  );
  const reader = page.getByRole("dialog");
  await reader.getByRole("button", { name: "Close" }).click();
  await expect(reader).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard\/messages\?view=all$/);
});

test("returning to the inbox restores its scroll position", async ({ page, mail }) => {
  await openInbox(page, mail);
  const region = page.locator("[data-app-scroll]");
  await region.evaluate((element) => element.scrollTo({ top: 600 }));
  await page.evaluate(() => {
    history.pushState(null, "", "/dashboard/sent");
    dispatchEvent(new Event("viewstatechange"));
  });
  await expect(page).toHaveTitle(/^Outbox/);
  await page.goBack();
  await expect.poll(() => region.evaluate((element) => element.scrollTop)).toBe(600);
});

test("the compose shortcut opens the editor once", async ({ page, mail }) => {
  await openInbox(page, mail, "/dashboard/messages?compose=1");
  await expect(page.getByLabel(/^Subject/)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/messages$/);
  await page.reload();
  await expect(page.getByText(FIRST_SUBJECT).first()).toBeVisible();
  await expect(page.getByLabel(/^Subject/)).toHaveCount(0);
});

test("a shortcut reuses the open window without losing a draft", async ({ page, mail }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "launchQueue", {
      value: {
        setConsumer(consumer: (launch: { targetURL: string }) => void) {
          consumer({ targetURL: location.href });
          Object.assign(window, {
            relaunch: (path: string) => consumer({ targetURL: new URL(path, location.href).href }),
          });
        },
      },
    });
  });
  await openInbox(page, mail);
  await page.evaluate(() => Reflect.get(window, "relaunch")("/dashboard/messages?compose=1"));
  await page.getByLabel(/^Subject/).fill("Still here");
  await page.evaluate(() => Reflect.get(window, "relaunch")("/dashboard/glance"));
  await expect(page).toHaveURL(/\/dashboard\/glance$/);
  await expect(page.getByLabel(/^Subject/)).toHaveValue("Still here");
  expect(mail.requests("GET", /^\/dashboard\/(messages|glance)/)).toHaveLength(1);
});

test("composing from the phone sidebar keeps the editor open", async ({ page, mail }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openInbox(page, mail);
  const entries = await page.evaluate(() => history.length);
  const editor = page.getByRole("dialog", { name: "New message" });
  for (let round = 0; round < 4; round += 1) {
    await page.getByRole("button", { name: "Open navigation" }).click();
    const sidebar = page.locator('[data-slot="sidebar"][data-mobile]');
    await expect(sidebar).toBeVisible();
    await page.waitForFunction(() => history.state?.layer);
    await sidebar.getByRole("button", { name: /Compose/ }).click();
    await expect(editor).toBeVisible();
    await page.waitForTimeout(300);
    await expect(editor).toBeVisible();
    await page.goBack();
    await expect(editor).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\/messages$/);
  }
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);
});

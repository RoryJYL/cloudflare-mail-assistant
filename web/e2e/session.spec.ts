import type { Page } from "@playwright/test";
import { compose, controlled, expect, FIRST_SUBJECT, openInbox, test } from "./test";

async function signInAgain(page: Page) {
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/dashboard\//);
}

test("an expired session returns to sign-in and back to the same mailbox view", async ({
  page,
  mail,
  context,
}) => {
  await openInbox(page, mail);
  await controlled(page);
  await context.clearCookies();
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await signInAgain(page);
  await expect(page).toHaveURL(/\/dashboard\/messages$/);
  await expect(page.getByText(FIRST_SUBJECT).first()).toBeVisible();
});

test("an expired session keeps the message being written", async ({
  page,
  mail,
  context,
  signIn,
}) => {
  await openInbox(page, mail);
  const editor = await compose(page, "Draft survives");
  await context.clearCookies();
  await editor.getByRole("button", { name: /Save/ }).click();
  await expect(editor.getByRole("alert")).toContainText("Your session expired");
  await expect(editor.getByRole("link", { name: "Sign in" })).toHaveAttribute("target", "_blank");
  await expect(editor.getByLabel(/^Subject/)).toHaveValue("Draft survives");
  await signIn();
  await expect(editor.getByRole("button", { name: "Saved" })).toBeVisible({ timeout: 10_000 });
  await expect(editor.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  expect(mail.drafts.size).toBe(1);
});

test("signing out leaves every window and hides mail from the back button", async ({
  page,
  mail,
  context,
}) => {
  await openInbox(page, mail);
  const other = await context.newPage();
  await openInbox(other, mail);
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  for (const window of [page, other]) {
    await expect(window.getByRole("heading", { name: "Signed out" })).toBeVisible();
  }
  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(FIRST_SUBJECT)).toHaveCount(0);
});

test("a different account reloads the mailbox once open work is finished", async ({
  page,
  mail,
  signIn,
}) => {
  await openInbox(page, mail);
  const editor = await compose(page, "Written by Ada");
  await signIn("grace@mail.example");
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
  await expect(page.getByText("The signed-in account changed").first()).toBeAttached();
  await expect(editor.getByLabel(/^Subject/)).toHaveValue("Written by Ada");
  const loads = mail.requests("GET", /^\/dashboard\/messages/).length;
  await editor.getByRole("button", { name: /Save/ }).click();
  await expect.poll(() => mail.requests("GET", /^\/dashboard\/messages/).length).toBe(loads + 1);
  await expect(page.getByText(FIRST_SUBJECT).first()).toBeVisible();
});

test("the browser never stores mailbox data", async ({ page, mail }) => {
  await openInbox(page, mail);
  await controlled(page);
  await page.getByText(FIRST_SUBJECT).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const stored = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        paths.push(new URL(request.url).pathname + new URL(request.url).search);
      }
    }
    const databases = (await indexedDB.databases?.()) ?? [];
    return { paths, databases, local: { ...localStorage }, session: { ...sessionStorage } };
  });
  expect(stored.paths.length).toBeGreaterThan(5);
  for (const path of stored.paths) {
    expect(path).toMatch(
      /^\/dashboard\/(assets\/[\w.-]+\.(js|css)|offline\/(retry\.js)?|favicon\.svg|theme-init\.js)$/,
    );
  }
  expect(stored.databases).toEqual([]);
  expect(JSON.stringify([stored.local, stored.session])).not.toMatch(/@|Invoice/);
});

test("signing out asks before discarding unsaved settings", async ({ page, mail, context }) => {
  await page.goto(`${mail.origin}/dashboard/settings`);
  const name = page.getByLabel(/Sender Display Name/i);
  await name.fill("Unsaved desk");
  const other = await context.newPage();
  await openInbox(other, mail);
  const leave = async () => {
    await page.getByRole("button", { name: /Account menu/ }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
  };
  await leave();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button", { name: "Keep Editing" }).click();
  await expect(name).toHaveValue("Unsaved desk");
  await name.fill("Unsaved desk!");
  await expect(name).toHaveValue("Unsaved desk!");
  await expect(other.getByText(FIRST_SUBJECT).first()).toBeVisible();
  await leave();
  await confirm.getByRole("button", { name: /^Discard/ }).click();
  for (const window of [page, other]) {
    await expect(window.getByRole("heading", { name: "Signed out" })).toBeVisible();
  }
});

test("a session redirect never flashes an access error", async ({ page, mail, context }) => {
  await openInbox(page, mail);
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (/have access|Sign in and come back/.test(document.body.textContent ?? "")) {
        sessionStorage.setItem("flashed", "1");
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await context.clearCookies();
  mail.delayed = /^\/dashboard\/messages$/;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await signInAgain(page);
  expect(await page.evaluate(() => sessionStorage.getItem("flashed"))).toBeNull();
});

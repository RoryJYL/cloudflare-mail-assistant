import { compose, controlled, expect, FIRST_SUBJECT, openInbox, test } from "./test";

test("an offline launch reconnects on its own and keeps the address", async ({ page, mail }) => {
  await openInbox(page, mail);
  await controlled(page);
  mail.unreachable = true;
  await page.goto(`${mail.origin}/dashboard/messages?view=all&q=Invoice`);
  await expect(page.getByRole("button", { name: "Reconnect" })).toBeVisible();
  mail.unreachable = false;
  await expect(page.getByText(FIRST_SUBJECT).first()).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\?view=all&q=Invoice$/);
});

test("a gateway failure offers the same recovery, a service error stays visible", async ({
  page,
  mail,
}) => {
  await openInbox(page, mail);
  await controlled(page);
  mail.gateway = 503;
  await page.reload();
  await expect(page.getByText("Gateway error")).toBeVisible();
  mail.gateway = 502;
  await page.reload();
  await expect(page.getByRole("button", { name: "Reconnect" })).toBeVisible();
  mail.gateway = 0;
  await page.getByRole("button", { name: "Reconnect" }).click();
  await expect(page.getByText(FIRST_SUBJECT).first()).toBeVisible();
});

test("losing the network settles new views and never replays writes", async ({
  page,
  mail,
  context,
}) => {
  await openInbox(page, mail);
  await controlled(page);
  const editor = await compose(page, "Offline");
  await context.setOffline(true);
  await expect(editor.getByText("You can keep editing offline")).toBeVisible();
  await editor.getByLabel(/^Subject/).fill("Offline edit");
  await expect(editor.getByRole("button", { name: /Send/ })).toBeDisabled();
  await context.setOffline(false);
  await expect(editor.getByRole("button", { name: /Send/ })).toBeEnabled();
  await expect(editor.getByLabel(/^Subject/)).toHaveValue("Offline edit");
  await expect(editor.getByRole("button", { name: "Saved" })).toBeVisible();
  expect([...mail.drafts.values()]).toMatchObject([{ subject: "Offline edit" }]);
  expect(mail.requests("POST", /\/send$/)).toHaveLength(0);
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);

  await context.setOffline(true);
  await page.evaluate(() => {
    history.pushState(null, "", "/dashboard/messages?view=starred");
    dispatchEvent(new Event("viewstatechange"));
  });
  await expect(page.getByText("Can’t reach the mailbox").first()).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(FIRST_SUBJECT).first()).toBeVisible();
});

test("an interrupted send can be retried without sending twice", async ({ page, mail }) => {
  await openInbox(page, mail);
  const editor = await compose(page, "Exactly once");
  await editor.getByLabel(/^To/).fill("mina@fabrikam.example");
  mail.drop = /^POST .*\/send$/;
  await editor.getByRole("button", { name: /Send/ }).click();
  await expect(editor.getByRole("alert")).toContainText("Retrying won’t send it twice");
  mail.drop = null;
  await editor.getByRole("button", { name: /Send/ }).click();
  await expect(editor).toHaveCount(0);
  expect(mail.requests("POST", /\/send$/).length).toBeGreaterThan(1);
  expect(mail.sent).toHaveLength(1);
});

test("a gateway reply after sending is reported as unconfirmed", async ({ page, mail }) => {
  await openInbox(page, mail);
  const editor = await compose(page, "Gateway");
  await editor.getByLabel(/^To/).fill("mina@fabrikam.example");
  mail.tamper = (path) =>
    path.endsWith("/send") ? new Response("<h1>Bad gateway</h1>", { status: 502 }) : undefined;
  await editor.getByRole("button", { name: /Send/ }).click();
  await expect(editor.getByRole("alert")).toContainText("Retrying won’t send it twice");
});

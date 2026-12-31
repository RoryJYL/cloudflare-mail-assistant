import { compose, controlled, expect, openInbox, test } from "./test";

test("a new release leaves open drafts alone and updates on request", async ({
  page,
  mail,
  context,
}) => {
  await openInbox(page, mail);
  await controlled(page);
  await page.evaluate(() => caches.open("another-app"));
  mail.release = "two";

  const other = await context.newPage();
  await openInbox(other, mail);
  await expect(page.getByText("An update is available")).toBeVisible();
  await expect(other.getByText("An update is available")).toHaveCount(0);
  expect(await other.evaluate(() => Reflect.get(globalThis, "__release"))).toBe("two");

  const editor = await compose(page, "Written before the update");
  expect(await page.evaluate(() => Reflect.get(globalThis, "__release"))).toBe("one");
  await expect(
    page.getByRole("button", { name: "Update", exact: true, includeHidden: true }),
  ).toBeDisabled();
  await editor.getByRole("button", { name: /Save/ }).click();
  await expect(editor.getByRole("status")).toContainText("saved");
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await page.getByRole("button", { name: "Update", exact: true }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(globalThis, "__release"))).toBe("two");
  await expect(page.getByText("An update is available")).toHaveCount(0);
  expect(await page.evaluate(() => caches.keys())).toContain("another-app");
});

test("a broken release is rejected and the previous one keeps working", async ({ page, mail }) => {
  await openInbox(page, mail);
  await controlled(page);
  const before = await page.evaluate(() => caches.keys());
  mail.release = "two";
  mail.tamper = (path) =>
    path === "/dashboard/offline/"
      ? new Response("<title>Sign in</title>", { headers: { "Content-Type": "text/html" } })
      : undefined;
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
    const worker = registration.installing;
    await new Promise<void>((resolve) => {
      if (!worker || worker.state === "redundant") resolve();
      else worker.addEventListener("statechange", () => worker.state === "redundant" && resolve());
    });
  });
  expect(await page.evaluate(() => caches.keys())).toEqual(before);
  mail.unreachable = true;
  await page.reload();
  await expect(page.getByRole("button", { name: "Reconnect" })).toBeVisible();
});

test("the mailbox works when service workers are unavailable", async ({ page, mail }) => {
  await page.addInitScript(() => {
    Object.defineProperty(ServiceWorkerContainer.prototype, "register", {
      value: () => Promise.reject(new DOMException("Blocked", "SecurityError")),
    });
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openInbox(page, mail);
  await compose(page, "No worker");
  expect(errors).toEqual([]);
});

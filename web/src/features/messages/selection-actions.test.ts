import { expect, it } from "vitest";
import { selectionActions, toggleMailRange } from "./selection-actions";

const saved = { id: "saved", isRead: true, archivedAt: "2026-12-20T11:00:00Z" };
const fresh = { id: "new", isRead: false, archivedAt: null };
it("对全已读、全归档的选择提供反向操作", () => {
  expect(selectionActions([saved])).toEqual({
    read: { op: "mark_unread", ids: ["saved"] },
    archive: { op: "unarchive", ids: ["saved"] },
  });
});
it("混合选择只更新未读、未归档的邮件", () => {
  expect(selectionActions([fresh, saved])).toEqual({
    read: { op: "mark_read", ids: ["new"] },
    archive: { op: "archive", ids: ["new"] },
  });
});
it("已读状态和归档状态独立判断", () => {
  expect(selectionActions([{ ...fresh, isRead: true }, saved])).toEqual({
    read: { op: "mark_unread", ids: ["new", "saved"] },
    archive: { op: "archive", ids: ["new"] },
  });
});

it("Shift 正反向连续选择与取消，锚点消失时仅选当前行", () => {
  const rows = [saved, { id: "mid" }, fresh, { id: "last" }];
  const checked = toggleMailRange(rows, new Set(["new", "last"]), "saved", "new");
  expect(checked).toEqual(new Set(["saved", "mid", "new", "last"]));
  expect(toggleMailRange(rows, checked, "new", "saved")).toEqual(new Set(["last"]));
  expect(toggleMailRange(rows, new Set(), "new", "gone")).toEqual(new Set(["new"]));
});

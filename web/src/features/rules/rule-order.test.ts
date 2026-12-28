import type { SenderRule } from "@server/policy/schema";
import { expect, it } from "vitest";
import { priorMatch } from "./rule-order";

const domain: SenderRule = {
  id: "sender01",
  enabled: true,
  match: "domain",
  value: "Example.org ",
  action: "inbox",
  note: "",
};
it("同域和子域发件地址提示更靠前的规则，不混淆相近的域名", () => {
  const address = { ...domain, match: "address" as const, value: "a@mail.example.org" };
  expect(priorMatch([domain, address], 1)).toBe(0);
  expect(priorMatch([domain, { ...address, value: "a@notexample.org" }], 1)).toBe(-1);
  expect(priorMatch([{ ...domain, enabled: false }, domain, address], 2)).toBe(1);
  expect(priorMatch([domain, { ...address, enabled: false }], 1)).toBe(-1);
});
it("主题匹配忽略大小写，前一条空规则不会覆盖所有主题", () => {
  const rule = { ...domain, match: "subject" as const, value: "Hello" };
  expect(priorMatch([rule, { ...rule, value: "hello world" }], 1)).toBe(0);
  expect(priorMatch([{ ...rule, value: " " }, rule], 1)).toBe(-1);
});

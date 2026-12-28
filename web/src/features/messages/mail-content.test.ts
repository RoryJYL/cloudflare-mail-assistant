import { describe, expect, it } from "vitest";
import { attachmentSize, checkFiles, MAX_BYTES, replySubject } from "./mail-content";

describe("attachment checks", () => {
  it("counts the draft and newly chosen files together", () => {
    const files = Array.from({ length: 19 }, () => ({ size: 5 }));
    expect(checkFiles(files, [{ size: 1 }])).toBeNull();
    expect(checkFiles(files, [{ size: 1 }, { size: 2 }])).toBe("fileCount");
  });
  it("checks total bytes before uploading any file", () => {
    expect(checkFiles([{ size: 100 }], [{ size: MAX_BYTES - 100 }])).toBeNull();
    expect(checkFiles([{ size: 100 }], [{ size: MAX_BYTES - 99 }])).toBe("fileSize");
    expect(checkFiles([], [{ size: 1 }, { size: 0 }])).toBe("fileEmpty");
  });
  it("shows readable sizes for both received and outgoing files", () => {
    expect([32, 1536, MAX_BYTES].map(attachmentSize)).toEqual(["32 B", "1.5 KB", "10 MB"]);
  });
});
it("does not stack reply prefixes or create a bare Re: subject", () => {
  expect(replySubject("  ")).toBe("");
  expect(replySubject("Status")).toBe("Re: Status");
  for (const s of ["RE: Status", "回复：安排", "回覆: 會議"]) expect(replySubject(s)).toBe(s);
});

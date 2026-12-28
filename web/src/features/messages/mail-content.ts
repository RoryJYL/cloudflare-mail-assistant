export const MAX_FILES = 20;
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_SUBJECT = 300;

export function attachmentSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const mb = bytes >= 1024 * 1024;
  const value = bytes / (mb ? 1024 * 1024 : 1024);
  return `${Number(value.toFixed(1))} ${mb ? "MB" : "KB"}`;
}

export function checkFiles(
  existing: readonly { size: number }[],
  incoming: readonly { size: number }[],
) {
  if (existing.length + incoming.length > MAX_FILES) return "fileCount";
  if (incoming.some((file) => file.size === 0)) return "fileEmpty";
  if ([...existing, ...incoming].reduce((sum, file) => sum + file.size, 0) > MAX_BYTES)
    return "fileSize";
  return null;
}

export function replySubject(value: string) {
  const subject = value.trim();
  return !subject || /^(re|回复|回覆)\s*[:：]/i.test(subject) ? subject : `Re: ${subject}`;
}

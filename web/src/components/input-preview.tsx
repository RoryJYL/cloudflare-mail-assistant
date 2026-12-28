import { type RefObject, useLayoutEffect, useState } from "react";

// Keep the native single-line editor. Show its full value below it only when
// horizontal scrolling would hide part of a recipient, subject or model ID.
export function InputPreview({
  input,
  value,
  mono = false,
}: {
  input: RefObject<HTMLInputElement | null>;
  value: string;
  mono?: boolean;
}) {
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const node = input.current;
    if (!node) return;
    const measure = () => setClipped(node.scrollWidth > node.clientWidth + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [input]);
  useLayoutEffect(() => {
    const node = input.current;
    if (node?.value === value) setClipped(node.scrollWidth > node.clientWidth + 1);
  }, [input, value]);
  return clipped && value ? (
    <span
      aria-hidden="true"
      className="max-h-24 overflow-y-auto text-xs leading-5 text-glaze-muted select-text [overflow-wrap:anywhere]"
    >
      <bdi className={mono ? "font-mono" : undefined}>{value}</bdi>
    </span>
  ) : null;
}

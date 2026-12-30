import { useEffect, useRef } from "react";
import { setMailFrameContent } from "@/lib/safe-html";

// srcdoc is a trusted, empty shell. The sender's content is only inserted
// after the sandbox and its network policy have taken effect.
function frameDocument(allowRemoteImages: boolean) {
  const images = allowRemoteImages ? "data: https:" : "data:";
  return `<!doctype html><html><head>
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src ${images}; base-uri 'none'; form-action 'none'">
<style>
  html { color-scheme: light; background: white; color: #202124; }
  html:root, html:root body { height: auto !important; min-height: 0 !important; }
  :where(body) { display: flow-root; margin: 0; overflow-wrap: anywhere; font: 15px/1.5 system-ui, sans-serif; }
  :where(table, div, img) { max-width: 100%; }
  :where(img[width][height]) { height: auto; }
  :where(pre) { white-space: pre-wrap; }
  @media (max-width: 640px) {
    :where(body, table, td, th, div, img) { min-width: 0 !important; }
  }
</style>
</head><body></body></html>`;
}

export function MailHtmlFrame({
  html,
  title,
  allowRemoteImages,
}: {
  html: string;
  title: string;
  allowRemoteImages: boolean;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    let observer: ResizeObserver | undefined;
    let animation = 0;
    // A key press inside a separate document doesn't bubble to the drawer.
    const forwardEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      frame.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
    };
    const render = () => {
      const doc = frame.contentDocument;
      if (doc?.URL !== "about:srcdoc" || !doc.body) return;
      observer?.disconnect();
      setMailFrameContent(frame, html, allowRemoteImages);
      doc.addEventListener("keydown", forwardEscape);
      const resizeFrame = () => {
        const height = Math.ceil(doc.documentElement.getBoundingClientRect().height);
        const border = frame.offsetHeight - frame.clientHeight;
        frame.style.height = `${Math.min(100000, Math.max(24, height)) + border}px`;
      };
      resizeFrame();
      // Image loads, responsive breakpoints and drawer resizing change the
      // document's natural height independently of the dashboard.
      observer = new ResizeObserver(() => {
        cancelAnimationFrame(animation);
        animation = requestAnimationFrame(resizeFrame);
      });
      observer.observe(doc.documentElement);
    };
    frame.addEventListener("load", render);
    if (frame.contentDocument?.readyState === "complete") render();
    return () => {
      frame.removeEventListener("load", render);
      frame.contentDocument?.removeEventListener("keydown", forwardEscape);
      observer?.disconnect();
      cancelAnimationFrame(animation);
    };
  }, [html, allowRemoteImages]);

  return (
    <iframe
      ref={ref}
      key={String(allowRemoteImages)}
      title={title}
      className="mail-html block w-full min-w-0 rounded-inner border border-glaze-line/60 bg-white"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      srcDoc={frameDocument(allowRemoteImages)}
    />
  );
}

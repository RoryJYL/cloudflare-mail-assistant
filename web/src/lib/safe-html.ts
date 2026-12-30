import { isSafeMailCss } from "@server/mail/sanitize-html";

// Mail is parsed without a browsing context, then checked before we adopt
// nodes. Never re-parse sanitized markup or put sender CSS in the app document.
const ALLOWED_ELEMENTS = [
  "a",
  "abbr",
  "address",
  "b",
  "bdi",
  "bdo",
  "big",
  "blockquote",
  "br",
  "caption",
  "center",
  "cite",
  "code",
  "col",
  "colgroup",
  "dd",
  "del",
  "dfn",
  "div",
  "dl",
  "dt",
  "em",
  "figcaption",
  "figure",
  "font",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "img",
  "ins",
  "kbd",
  "li",
  "mark",
  "ol",
  "p",
  "pre",
  "q",
  "s",
  "samp",
  "small",
  "span",
  "strike",
  "strong",
  "sub",
  "sup",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "time",
  "tr",
  "tt",
  "u",
  "ul",
  "var",
  "wbr",
] as const;

// Only the isolated reader can opt in to the sender's styles and selectors.
const ALLOWED_ATTRIBUTES = [
  "align",
  "alt",
  "border",
  "cellpadding",
  "cellspacing",
  "colspan",
  "datetime",
  "dir",
  "face",
  "height",
  "href",
  "lang",
  "rowspan",
  "size",
  "span",
  "src",
  "start",
  "title",
  "type",
  "valign",
  "width",
] as const;

/**
 * Removed together with their content: code, embedded documents/media,
 * form controls, and raw-text/metadata blocks.
 */
const DROP_WITH_CONTENT = new Set([
  "applet",
  "audio",
  "base",
  "canvas",
  "datalist",
  "embed",
  "frame",
  "frameset",
  "head",
  "iframe",
  "input",
  "link",
  "math",
  "meta",
  "noembed",
  "noframes",
  "noscript",
  "object",
  "optgroup",
  "option",
  "plaintext",
  "script",
  "select",
  "svg",
  "template",
  "textarea",
  "title",
  "video",
  "xml",
  "xmp",
]);

const ALLOWED_ELEMENT_SET = new Set<string>(ALLOWED_ELEMENTS);
const ALLOWED_ATTR_SET = new Set<string>(ALLOWED_ATTRIBUTES);

const FRAME_ELEMENTS = new Set(["article", "footer", "header", "main", "section"]);
const FRAME_ATTRIBUTES = new Set([
  "class",
  "id",
  "style",
  "hidden",
  "bgcolor",
  "color",
  "text",
  "hspace",
  "vspace",
  "nowrap",
]);

export function setMailFrameContent(
  frame: HTMLIFrameElement,
  html: string,
  allowRemoteImages: boolean,
): void {
  const doc = frame.contentDocument;
  if (
    doc?.URL !== "about:srcdoc" ||
    !frame.hasAttribute("sandbox") ||
    frame.sandbox.contains("allow-scripts")
  )
    return;

  // Parsing a full document retains body attributes and styles from the head.
  // The detached document has no window and cannot request remote images.
  const source = document.implementation.createHTMLDocument("");
  source.documentElement.innerHTML = html;
  const body = source.body;
  if (body?.localName !== "body") return;
  sanitizeNodeTree(source.head, allowRemoteImages, true);
  sanitizeAttributes(body, allowRemoteImages, true);
  sanitizeNodeTree(body, allowRemoteImages, true);
  for (const image of body.querySelectorAll<HTMLImageElement>("img:not([src])")) {
    // Keep template visibility rules on alternate text when images are off.
    if (!image.alt || image.hidden) {
      image.remove();
      continue;
    }
    const fallback = source.createElement("span");
    fallback.textContent = image.alt;
    for (const name of ["class", "id", "style"]) {
      const value = image.getAttribute(name);
      if (value) fallback.setAttribute(name, value);
    }
    image.replaceWith(fallback);
  }
  hardenLinks(body);
  // Preserve body-child selectors and keep the trusted frame stylesheet first.
  for (const style of doc.head.querySelectorAll("style[data-mail-style]")) style.remove();
  for (const style of source.head.querySelectorAll("style")) {
    style.setAttribute("data-mail-style", "");
    doc.head.append(style);
  }
  doc.body.replaceWith(body);
}

export function sanitizeNodeTree(
  root: ParentNode,
  allowRemoteImages = false,
  isolated = false,
): void {
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    if (node.nodeType !== Node.ELEMENT_NODE) {
      node.remove();
      continue;
    }
    const el = node as Element;
    const tag = el.localName.toLowerCase();
    if (DROP_WITH_CONTENT.has(tag) || el.namespaceURI !== "http://www.w3.org/1999/xhtml") {
      el.remove();
      continue;
    }
    if (tag === "style") {
      if (!isolated || !isSafeMailCss(el.textContent ?? "")) {
        el.remove();
      } else {
        sanitizeAttributes(el, allowRemoteImages, isolated);
      }
      continue;
    }
    // Clean the subtree first so unwrapped children are already safe.
    sanitizeNodeTree(el, allowRemoteImages, isolated);
    if (!ALLOWED_ELEMENT_SET.has(tag) && !(isolated && FRAME_ELEMENTS.has(tag))) {
      el.replaceWith(extractChildren(el, el.ownerDocument));
      continue;
    }
    sanitizeAttributes(el, allowRemoteImages, isolated);
  }
}

function sanitizeAttributes(el: Element, allowRemoteImages: boolean, isolated: boolean) {
  const tag = el.localName;
  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    if (isolated && (FRAME_ATTRIBUTES.has(name) || (name === "media" && tag === "style"))) {
      if (name === "style" && !isSafeMailCss(attr.value)) el.removeAttribute(attr.name);
      continue;
    }
    if (!ALLOWED_ATTR_SET.has(name) || (name === "href" && tag !== "a")) {
      el.removeAttribute(attr.name);
      continue;
    }
    if (
      name === "src" &&
      (tag !== "img" || (!allowRemoteImages && !/^data:/i.test(attr.value.trim())))
    ) {
      el.removeAttribute(attr.name);
      continue;
    }
    if ((name === "href" || name === "src") && !isSafeUrl(attr.value, name === "src")) {
      el.removeAttribute(attr.name);
    }
  }
}

function extractChildren(parent: ParentNode, doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment();
  while (parent.firstChild) {
    frag.appendChild(parent.firstChild);
  }
  return frag;
}

export function isSafeUrl(raw: string, allowDataImage: boolean): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (!allowDataImage && trimmed.startsWith("#")) return true;
  if (
    allowDataImage &&
    /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]*$/i.test(trimmed)
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (allowDataImage) {
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    }
    return (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:" ||
      parsed.protocol === "tel:"
    );
  } catch {
    return false;
  }
}

function hardenLinks(container: HTMLElement): void {
  for (const a of Array.from(container.querySelectorAll("a"))) {
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  }
}

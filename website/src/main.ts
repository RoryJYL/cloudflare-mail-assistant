// Open linked answers before the browser scrolls to them, including on a repeat click.
for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href^='#']")) {
  const answer = document.getElementById(link.hash.slice(1));
  if (!(answer instanceof HTMLDetailsElement)) continue;
  if (location.hash === link.hash) answer.open = true;
  link.addEventListener("click", () => {
    answer.open = true;
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === link.hash) answer.open = true;
  });
}

const messages = document.querySelectorAll<HTMLButtonElement>(".choices button");
const phone = document.querySelector<HTMLElement>(".phone");
const replay = document.querySelector<HTMLButtonElement>("#replay");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function activeBanner() {
  return phone?.querySelector<HTMLElement>("[id^='alert-']:not([hidden]) .push");
}

function showAlert() {
  const banner = activeBanner();
  if (!banner) return;
  for (const detail of banner.querySelectorAll("details")) detail.open = false;
  for (const animation of banner.getAnimations()) animation.cancel();
  banner.animate(
    reducedMotion.matches
      ? [{ opacity: 0.35 }, { opacity: 1 }]
      : [
          { opacity: 0, transform: "translateY(-55px) scale(.95)" },
          { opacity: 1, transform: "translateY(3px)", offset: 0.8 },
          { transform: "translateY(0)" },
        ],
    { duration: reducedMotion.matches ? 160 : 540, easing: "ease-out" },
  );
}

if (phone && replay) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry && entry.intersectionRatio >= 0.6) {
        observer.disconnect();
        showAlert();
      }
    },
    { threshold: 0.6 },
  );
  observer.observe(phone);
  replay.addEventListener("click", showAlert);

  for (const message of messages) {
    message.addEventListener("click", () => {
      for (const button of messages) {
        const selected = button === message;
        button.setAttribute("aria-pressed", String(selected));
        for (const id of button.getAttribute("aria-controls")?.split(" ") ?? []) {
          const panel = document.getElementById(id);
          if (!panel) continue;
          panel.hidden = !selected;
          if (!selected) {
            for (const detail of panel.querySelectorAll("details")) detail.open = false;
          }
        }
      }
      replay.hidden = !activeBanner();
      showAlert();
    });
  }
}

const copy = document.querySelector<HTMLButtonElement>("#copy");
const label = copy?.querySelector("span");
if (copy && label) {
  const original = label.textContent;
  const en = document.documentElement.lang === "en";
  let reset: number;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copy.dataset.code ?? "");
      label.textContent = en ? "Copied" : "已复制";
    } catch {
      label.textContent = en ? "Copy manually" : "请手动复制";
    }
    clearTimeout(reset);
    reset = window.setTimeout(() => {
      label.textContent = original;
    }, 2200);
  });
}

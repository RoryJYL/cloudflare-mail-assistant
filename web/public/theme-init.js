let scheme;
try {
  scheme = localStorage.getItem("color-scheme");
} catch {}
const dark =
  scheme === "dark" || (scheme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
document.documentElement.classList.toggle("dark", dark);
document.documentElement.style.colorScheme = dark ? "dark" : "light";
document.querySelector('meta[name="theme-color"]').content = dark ? "#0d0f13" : "#f7f8fb";

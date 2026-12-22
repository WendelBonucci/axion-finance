export function wallpaper(value: string) {
  const el = document.documentElement;
  if (value && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)) return;
  if (value.startsWith("data:image/jpeg;base64,")) el.style.setProperty("--ax-wall", `url("${value}")`);
  else el.style.removeProperty("--ax-wall");
  el.classList.toggle("has-wall", !!value);
}

export function preferenceKey(uid: string, field: "ax-wall" | "ax-lang" | "ax-font" | "vt-theme") {
  return `ax:appearance:${uid}:${field}`;
}

export function applyTheme(value: string | null) {
  const theme = value && ["light", "pink", "deep", "cyberpunk"].includes(value) ? value : "dark";
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle("dark", theme !== "light" && theme !== "pink");
  return theme;
}

export function applyAppearance(uid: string) {
  const root = document.documentElement;
  function reset() {
    wallpaper("");
    applyTheme("dark");
    delete root.dataset.font;
    root.lang = "pt-BR";
  }
  reset();
  try {
    const font = localStorage.getItem(preferenceKey(uid, "ax-font"));
    if (font && /^[0-6]$/.test(font)) root.dataset.font = font;
    applyTheme(localStorage.getItem(preferenceKey(uid, "vt-theme")));
    wallpaper(localStorage.getItem(preferenceKey(uid, "ax-wall")) || "");
  } catch {
    reset();
  }
  return reset;
}

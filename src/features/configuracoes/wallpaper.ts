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

export function applyAppearance(uid: string) {
  const root = document.documentElement;
  function reset() {
    wallpaper("");
    root.classList.add("dark");
    delete root.dataset.font;
    root.lang = "pt-BR";
  }
  reset();
  try {
    const font = localStorage.getItem(preferenceKey(uid, "ax-font"));
    if (font && /^[0-6]$/.test(font)) root.dataset.font = font;
    root.classList.toggle("dark", localStorage.getItem(preferenceKey(uid, "vt-theme")) !== "light");
    wallpaper(localStorage.getItem(preferenceKey(uid, "ax-wall")) || "");
  } catch {
    reset();
  }
  return reset;
}

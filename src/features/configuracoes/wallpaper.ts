export function wallpaper(value: string) {
  const el = document.documentElement;
  if (value && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)) return;
  if (value.startsWith("data:image/jpeg;base64,")) el.style.setProperty("--ax-wall", `url("${value}")`);
  else el.style.removeProperty("--ax-wall");
  el.classList.toggle("has-wall", !!value);
}
export function loadWallpaper() {
  try {
    wallpaper(localStorage.getItem("ax-wall") || "");
  } catch {
    wallpaper("");
  }
}

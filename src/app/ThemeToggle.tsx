"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

export default function ThemeToggle() {
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === "vt-theme") document.documentElement.classList.toggle("dark", event.newValue !== "light");
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("vt-theme", dark ? "dark" : "light");
    } catch {
      return;
    }
  }

  return (
    <button className="vt-theme" type="button" onClick={toggle}>
      <span className="to-light" title="Ativar tema claro">
        <Sun />
        <span className="sr-only">Ativar tema claro</span>
      </span>
      <span className="to-dark" title="Ativar tema escuro">
        <Moon />
        <span className="sr-only">Ativar tema escuro</span>
      </span>
    </button>
  );
}

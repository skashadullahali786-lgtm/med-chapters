"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { useStoredValue, writeStoredValue } from "@/lib/client-state";

const themeKey = "pg-theme";

/** Light/dark switch shared by every page (the choice is kept in this browser). */
export default function ThemeToggle() {
  const dark = useStoredValue(themeKey) === "dark";
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  return (
    <button
      className="icon-button"
      aria-label={dark ? "Use light mode" : "Use dark mode"}
      onClick={() => writeStoredValue(themeKey, dark ? "light" : "dark")}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

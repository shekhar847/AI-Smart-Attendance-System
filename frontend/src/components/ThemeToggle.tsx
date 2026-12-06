"use client";

import { useState, useEffect } from "react";
import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
  className?: string;
  onThemeChange?: (isDark: boolean) => void;
}

/** Shared light/dark theme toggle synced with localStorage and document root class. */
export default function ThemeToggle({ className = "", onThemeChange }: ThemeToggleProps) {
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    const isDark = localStorage.getItem("theme") !== "light";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
    onThemeChange?.(isDark);
  }, []);

  const toggleDarkMode = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    localStorage.setItem("theme", nextDark ? "dark" : "light");
    onThemeChange?.(nextDark);
  };

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:scale-105 cursor-pointer ${className}`}
      title="Toggle Theme"
      aria-label="Toggle Theme"
    >
      {darkMode ? (
        <Sun size={20} className="text-amber-400" />
      ) : (
        <Moon size={20} className="text-slate-700" />
      )}
    </button>
  );
}

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

export default function ThemeToggle({ className = "" }) {
  const { isDark, isTransitioning, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      disabled={isTransitioning}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`theme-toggle-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all duration-200 cursor-pointer active:scale-90 disabled:opacity-70 ${
        isDark
          ? "border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700 hover:rotate-12"
          : "border-gray-200 bg-white text-blue-600 hover:bg-gray-100 hover:-rotate-12"
      } ${className}`}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { flushSync } from "react-dom";

const ThemeContext = createContext({
  theme: "light",
  isDark: false,
  isTransitioning: false,
  toggleTheme: () => {},
});

const STORAGE_KEY = "collegedocs-theme";

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  });
  const [isTransitioning, setIsTransitioning] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(
    (event) => {
      if (busyRef.current) return;

      const nextTheme = theme === "dark" ? "light" : "dark";
      const toDark = nextTheme === "dark";

      // Capture exact center of the Moon/Sun icon button
      let originX = window.innerWidth - 64;
      let originY = 32;
      if (event?.currentTarget) {
        const rect = event.currentTarget.getBoundingClientRect();
        originX = rect.left + rect.width / 2;
        originY = rect.top + rect.height / 2;
      }

      const maxRadius = Math.hypot(
        Math.max(originX, window.innerWidth - originX),
        Math.max(originY, window.innerHeight - originY)
      );

      const root = document.documentElement;
      root.style.setProperty("--theme-origin-x", `${originX}px`);
      root.style.setProperty("--theme-origin-y", `${originY}px`);
      root.style.setProperty("--theme-max-radius", `${Math.ceil(maxRadius)}px`);

      const applyDomTheme = () => {
        root.classList.toggle("dark", toDark);
        root.style.colorScheme = nextTheme;
        flushSync(() => setTheme(nextTheme));
      };

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (prefersReduced || typeof document.startViewTransition !== "function") {
        applyDomTheme();
        return;
      }

      busyRef.current = true;
      setIsTransitioning(true);
      root.classList.add("theme-vt-spread");

      const transition = document.startViewTransition(() => {
        applyDomTheme();
      });

      transition.finished
        .catch(() => {})
        .finally(() => {
          root.classList.remove("theme-vt-spread");
          busyRef.current = false;
          setIsTransitioning(false);
        });
    },
    [theme]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === "dark",
        isTransitioning,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

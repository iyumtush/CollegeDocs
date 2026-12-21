import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { flushSync } from "react-dom";

const ThemeContext = createContext({
  theme: "light",
  isDark: false,
  isTransitioning: false,
  toggleTheme: () => {},
});

const STORAGE_KEY = "collegedocs-theme";

// Deterministic organic ink droplets around the splash impact point
const INK_DROPLETS = [
  { x: -34, y: -22, r: 22, delay: 0.03 },
  { x: 30, y: -28, r: 18, delay: 0.05 },
  { x: -46, y: 8, r: 16, delay: 0.04 },
  { x: 48, y: 14, r: 24, delay: 0.02 },
  { x: -18, y: 38, r: 20, delay: 0.06 },
  { x: 24, y: 42, r: 15, delay: 0.05 },
  { x: -62, y: -14, r: 11, delay: 0.08 },
  { x: 64, y: -18, r: 13, delay: 0.09 },
  { x: -58, y: 34, r: 10, delay: 0.1 },
  { x: 58, y: 44, r: 12, delay: 0.08 },
  { x: 0, y: -56, r: 14, delay: 0.07 },
  { x: 6, y: 58, r: 13, delay: 0.09 },
  { x: -80, y: 4, r: 7, delay: 0.12 },
  { x: 82, y: -2, r: 8, delay: 0.11 },
  { x: -38, y: -52, r: 8, delay: 0.1 },
  { x: 42, y: -54, r: 9, delay: 0.11 },
];

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  });
  const [effect, setEffect] = useState(null); // { mode: 'ink' | 'wiper', x, y, key }
  const isTransitioningRef = useRef(false);
  const cleanupTimerRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors (private mode, etc.)
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current) clearTimeout(cleanupTimerRef.current);
    };
  }, []);

  const toggleTheme = useCallback(
    (event) => {
      if (isTransitioningRef.current) return;

      const nextTheme = theme === "dark" ? "light" : "dark";
      const toDark = nextTheme === "dark";

      // Capture exact click origin from the theme button
      let originX = window.innerWidth - 72;
      let originY = 36;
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
      root.style.setProperty("--theme-max-radius", `${Math.ceil(maxRadius * 1.15)}px`);

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (prefersReduced) {
        setTheme(nextTheme);
        return;
      }

      isTransitioningRef.current = true;
      const mode = toDark ? "ink" : "wiper";
      const durationMs = toDark ? 820 : 880;
      const transitionKey = Date.now();

      // Trigger visual overlay (black ink splash OR wiper/eraser blade)
      setEffect({ mode, x: originX, y: originY, key: transitionKey });

      const applyDomTheme = () => {
        root.classList.toggle("dark", toDark);
        root.style.colorScheme = nextTheme;
        flushSync(() => setTheme(nextTheme));
      };

      const finish = () => {
        root.classList.remove("theme-vt-ink", "theme-vt-wiper");
        setEffect(null);
        isTransitioningRef.current = false;
      };

      if (typeof document.startViewTransition === "function") {
        root.classList.remove("theme-vt-ink", "theme-vt-wiper");
        root.classList.add(toDark ? "theme-vt-ink" : "theme-vt-wiper");

        const vt = document.startViewTransition(() => {
          applyDomTheme();
        });

        vt.finished
          .catch(() => {})
          .finally(() => {
            if (cleanupTimerRef.current) clearTimeout(cleanupTimerRef.current);
            cleanupTimerRef.current = setTimeout(finish, 80);
          });
      } else {
        // Fallback for browsers without View Transitions API
        setTimeout(applyDomTheme, toDark ? 240 : 420);
        if (cleanupTimerRef.current) clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = setTimeout(finish, durationMs);
      }
    },
    [theme]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === "dark",
        isTransitioning: Boolean(effect),
        toggleTheme,
      }}
    >
      {children}

      {/* Visual Overlay Layer */}
      {effect?.mode === "ink" && (
        <div
          key={`ink-${effect.key}`}
          className="theme-ink-overlay"
          aria-hidden="true"
        >
          <svg
            className="theme-ink-svg"
            style={{
              left: `${effect.x}px`,
              top: `${effect.y}px`,
            }}
            viewBox="-120 -120 240 240"
          >
            {/* Central organic thrown black paint splatter */}
            <path
              className="theme-ink-blob"
              fill="#05080f"
              d="M0,-58 C16,-62 28,-42 40,-44 C54,-46 58,-24 64,-12 C72,4 58,20 56,34 C54,50 34,56 18,62 C2,68 -14,58 -28,60 C-44,62 -52,44 -58,30 C-66,14 -68,-6 -58,-22 C-50,-36 -44,-52 -28,-54 C-18,-56 -10,-54 0,-58 Z"
            />
            {/* Secondary flying droplets */}
            {INK_DROPLETS.map((d, idx) => (
              <circle
                key={idx}
                className="theme-ink-droplet"
                cx={d.x}
                cy={d.y}
                r={d.r * 0.42}
                fill="#070b14"
                style={{
                  "--drop-x": `${d.x * 2.1}px`,
                  "--drop-y": `${d.y * 2.1}px`,
                  animationDelay: `${d.delay}s`,
                }}
              />
            ))}
          </svg>
        </div>
      )}

      {effect?.mode === "wiper" && (
        <div
          key={`wiper-${effect.key}`}
          className="theme-wiper-overlay"
          aria-hidden="true"
        >
          <div className="theme-wiper-track">
            {/* Soft clean sheen trail behind the eraser */}
            <div className="theme-wiper-sheen" />
            {/* Sleek angled wiper / eraser bar */}
            <div className="theme-wiper-blade">
              <div className="theme-wiper-grip" />
              <div className="theme-wiper-edge" />
            </div>
          </div>
        </div>
      )}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

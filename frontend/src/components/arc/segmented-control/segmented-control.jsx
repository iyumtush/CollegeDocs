import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { motionTokensV2 as motionTokens } from "../lib/motion-tokens";
import styles from "./segmented-control.module.css";

/**
 * Ported from Arc UI (https://uiarc.dev/r/segmented-control.json).
 * Gliding spring highlight indicator with arrow-key navigation and reduced-motion support.
 */
export default function SegmentedControl({
  options,
  value,
  onValueChange,
  label,
  onOptionIntent,
  fullWidth,
  bordered = false,
  size = "md",
  tone = "default",
  className = "",
  indicatorTransition,
}) {
  const id = useId();
  const reduced = useReducedMotion();
  const [keyboard, setKeyboard] = useState(false);
  const track = useRef(null);

  // Fade scroll edges only on the side with overflow.
  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;
    const edges = () => {
      const rest = node.scrollWidth - node.clientWidth - node.scrollLeft;
      node.toggleAttribute("data-fade-start", node.scrollLeft > 1);
      node.toggleAttribute("data-fade-end", rest > 1);
    };
    edges();
    node.addEventListener("scroll", edges, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(edges);
    observer?.observe(node);
    return () => {
      node.removeEventListener("scroll", edges);
      observer?.disconnect();
    };
  }, [options.length]);

  // Keep selected option scrolled into view when overflowing horizontally.
  const first = useRef(true);
  useEffect(() => {
    const node = track.current;
    const button = node?.querySelector('[aria-pressed="true"]');
    if (!node || !button || node.scrollWidth <= node.clientWidth) {
      first.current = false;
      return;
    }
    const room = 20;
    const start = button.offsetLeft - room;
    const end = button.offsetLeft + button.offsetWidth + room - node.clientWidth;
    const left = node.scrollLeft > start ? start : node.scrollLeft < end ? end : node.scrollLeft;
    if (left !== node.scrollLeft) {
      node.scrollTo({
        left: Math.max(0, left),
        behavior: first.current || reduced || keyboard ? "auto" : "smooth",
      });
    }
    first.current = false;
  }, [value, reduced, keyboard]);

  // Arrow keys, Home and End move selection like a tab list.
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const onKeyDown = (event) => {
    const last = options.length - 1;
    const target =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? selectedIndex === last
          ? 0
          : selectedIndex + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? selectedIndex === 0
            ? last
            : selectedIndex - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : -1;
    if (target < 0 || !options[target]) return;
    event.preventDefault();
    setKeyboard(true);
    onValueChange(options[target].value);
    track.current
      ?.querySelector(`[data-value="${CSS.escape(options[target].value)}"]`)
      ?.focus({ preventScroll: true });
  };

  return (
    <div
      className={`${styles.root} ${className}`.trim()}
      role="group"
      aria-label={label}
      data-full-width={fullWidth || undefined}
      data-bordered={bordered ? "true" : undefined}
      data-size={size}
      data-tone={tone}
    >
      <LayoutGroup id={id}>
        <motion.div ref={track} layoutScroll className={styles.track}>
          {options.map((option, index) => (
            <button
              key={option.value}
              id={`${id}-${option.value}`}
              className={styles.button}
              type="button"
              data-value={option.value}
              aria-pressed={value === option.value}
              tabIndex={index === selectedIndex ? 0 : -1}
              onClick={(event) => {
                setKeyboard(event.detail === 0);
                onValueChange(option.value);
              }}
              onKeyDown={onKeyDown}
              onPointerEnter={onOptionIntent ? () => onOptionIntent(option.value) : undefined}
              onFocus={onOptionIntent ? () => onOptionIntent(option.value) : undefined}
            >
              {value === option.value && (
                <motion.span
                  className={styles.selection}
                  layoutId={indicatorTransition?.duration === 0 ? undefined : "selection"}
                  layoutDependency={value}
                  transition={
                    reduced || keyboard
                      ? { duration: 0 }
                      : indicatorTransition ?? motionTokens.spring.morph
                  }
                  aria-hidden="true"
                />
              )}
              <span className={styles.label}>
                {option.icon}
                {option.label}
                {option.accessory}
              </span>
            </button>
          ))}
        </motion.div>
      </LayoutGroup>
    </div>
  );
}

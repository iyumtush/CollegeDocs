import { useLayoutEffect, useRef } from "react";
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion } from "motion/react";
import { motionTokensV2 as motionTokens } from "../lib/motion-tokens";
import styles from "./status-dot.module.css";

const presets = {
  online: { label: "Online", tone: "success", shape: "dot", pulse: true },
  busy: { label: "Busy", tone: "danger", shape: "bar", pulse: false },
  away: { label: "Away", tone: "warning", shape: "moon", pulse: false },
  degraded: { label: "Degraded", tone: "warning", shape: "diamond", pulse: false },
  offline: { label: "Offline", tone: "neutral", shape: "ring", pulse: false },
};

function Swap(props) {
  const present = useIsPresent();
  return <motion.span {...props} aria-hidden={present ? undefined : true} />;
}

function Label({ text }) {
  const reduced = useReducedMotion();
  const measure = useRef(null);
  const measured = useRef(null);
  const width = useMotionValue("auto");

  useLayoutEffect(() => {
    const node = measure.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const current = node.textContent;
      const next = Math.ceil(entry.borderBoxSize?.[0]?.inlineSize ?? node.offsetWidth);
      if (next && !reduced && measured.current !== null && measured.current !== current) {
        animate(width, next, motionTokens.spring.morph);
      } else {
        width.jump(next || "auto");
      }
      measured.current = next ? current : null;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced, width]);

  const enter = { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] };
  return (
    <motion.span className={styles.label} style={{ width }}>
      <span ref={measure} className={styles.measure} aria-hidden="true">
        {text}
      </span>
      <AnimatePresence mode="popLayout" initial={false}>
        <Swap
          key={text}
          className={styles.text}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: reduced ? 0 : motionTokens.duration.exit } }}
          transition={reduced ? { duration: 0 } : enter}
        >
          {text}
        </Swap>
      </AnimatePresence>
    </motion.span>
  );
}

const titleCase = (value) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/[-_]+/g, " ") : value;

/**
 * Ported from Arc UI (https://uiarc.dev/r/status-dot.json).
 * Animated morphing status indicator with pulsing live halo.
 */
export function StatusDot({
  status = "online",
  label,
  showLabel = true,
  tone,
  shape,
  pulse,
  size = "sm",
  color,
  announce = false,
  className = "",
  style,
  ...props
}) {
  const preset = presets[status];
  const text = label ?? preset?.label ?? titleCase(status);
  const resolvedTone = tone ?? preset?.tone ?? "neutral";
  const resolvedShape = shape ?? preset?.shape ?? "dot";
  const live = pulse ?? preset?.pulse ?? false;
  const classes = [styles.root, styles[size], className].filter(Boolean).join(" ");

  return (
    <span
      {...props}
      className={classes}
      style={color ? { ...style, "--sd-color": color } : style}
      data-status={status}
      data-tone={resolvedTone}
      data-shape={resolvedShape}
      data-live={live || undefined}
      role={announce ? "status" : props.role}
      aria-live={announce ? "polite" : props["aria-live"]}
    >
      <span className={styles.mark} aria-hidden="true">
        <span className={styles.halo} />
        <span className={styles.dot}>
          <span className={styles.bar} />
          <span className={styles.moon} />
        </span>
      </span>
      {showLabel ? <Label text={text} /> : <span className={styles.hidden}>{text}</span>}
    </span>
  );
}

export default StatusDot;

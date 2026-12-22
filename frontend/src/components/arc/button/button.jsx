import { forwardRef, isValidElement, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion } from "motion/react";
import { motionTokensV2 as motionTokens } from "../lib/motion-tokens";
import styles from "./button.module.css";

/** Icon buttons press a little deeper, wide buttons a little less, so every size reads as the same push. */
const pressVariants = {
  pressed: (button) => {
    const node = button.current;
    const width = node?.offsetWidth ?? 0;
    const computed = node ? getComputedStyle(node) : null;
    const base = parseFloat(computed?.getPropertyValue("--press-scale") ?? "") || 0.97;
    const icon = parseFloat(computed?.getPropertyValue("--press-scale-icon") ?? "") || 0.96;
    return {
      scale: width > 220 ? 1 - (1 - base) / 2 : width && width <= 48 ? icon : base,
      transition: { duration: motionTokens.duration.instant, ease: [...motionTokens.ease.standard] },
    };
  },
};

const rest = { opacity: 1, y: 0, scale: 1 };
/** One clean crossfade: the new label fades in place, the outgoing one fades out faster. */
const textIn = { opacity: 0, y: 0 };
const textOut = { opacity: 0, transition: { duration: motionTokens.duration.instant, ease: [...motionTokens.ease.standard] } };
const iconIn = { opacity: 0, scale: 0.85 };
const iconOut = { opacity: 0, transition: { duration: motionTokens.duration.instant, ease: [...motionTokens.ease.standard] } };
const fadeIn = { ...rest, opacity: 1 };
const fadeOut = { opacity: 0, transition: { duration: 0 } };
/** Scale rides the spring; opacity tweens. */
const iconEnter = {
  ...motionTokens.spring.snappy,
  opacity: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.enter] },
};

/** A key for the label content: text plus element names, so a new label or icon crossfades while prop-only updates stay in place. */
function labelKey(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") return String(node);
  if (Array.isArray(node)) return node.map(labelKey).join("");
  if (!isValidElement(node)) return "";
  const type = node.type;
  return `<${typeof type === "string" ? type : type?.displayName ?? type?.name ?? ""}>${labelKey(node.props?.children)}`;
}

/** Springs the slot to the natural width of the incoming label when it changes, so a new label never snaps the button's size. */
function useMorphWidth(content, key, reduced) {
  const width = useMotionValue("auto");
  const lastKey = useRef(key);
  const armedUntil = useRef(0);

  useLayoutEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    armedUntil.current = performance.now() + 700;
  }, [key]);

  useEffect(() => {
    const node = content.current;
    const slot = node?.parentElement;
    if (!node || !slot || typeof ResizeObserver === "undefined") return;
    let measured = false;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const next = entry.contentRect.width;
      if (!next || !measured || reduced || performance.now() > armedUntil.current) {
        measured = next > 0;
        width.jump(next || "auto");
        delete slot.dataset.morphing;
        return;
      }
      slot.dataset.morphing = "";
      animate(width, next, {
        ...motionTokens.spring.morph,
        onComplete: () => {
          delete slot.dataset.morphing;
        },
      });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [content, reduced, width]);

  return width;
}

const LabelPhase = forwardRef(function LabelPhase({ children, icon, reduced }, ref) {
  const present = useIsPresent();
  return (
    <motion.span
      ref={ref}
      className={styles.labelPhase}
      aria-hidden={present ? undefined : true}
      initial={reduced ? fadeIn : icon ? iconIn : textIn}
      animate={rest}
      exit={reduced ? fadeOut : icon ? iconOut : textOut}
      transition={
        reduced
          ? { duration: 0 }
          : icon
            ? iconEnter
            : { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] }
      }
    >
      {children}
    </motion.span>
  );
});

export const Button = forwardRef(function Button(
  {
    className,
    variant = "primary",
    size = "md",
    iconOnly = false,
    loading = false,
    disabled,
    children,
    onClick,
    ...props
  },
  ref
) {
  const reduceMotion = useReducedMotion() ?? false;
  const buttonRef = useRef(null);
  const contentRef = useRef(null);
  const key = labelKey(children);
  const width = useMorphWidth(contentRef, key, reduceMotion);

  const setRefs = useCallback(
    (node) => {
      buttonRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref]
  );

  const popup = props["aria-haspopup"];
  const anchorsLayer =
    (popup !== undefined && popup !== false && popup !== "false") ||
    props.role === "combobox" ||
    props["data-state"] !== undefined;
  const inert =
    disabled || loading || props["aria-disabled"] === true || props["aria-disabled"] === "true";

  const classes = [
    styles.button,
    styles[variant] || styles.primary,
    styles[size] || styles.md,
    iconOnly && styles.iconOnly,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <motion.button
      ref={setRefs}
      tabIndex={props.tabIndex ?? 0}
      className={classes}
      disabled={disabled}
      aria-busy={loading || undefined}
      custom={buttonRef}
      variants={pressVariants}
      whileTap={reduceMotion || anchorsLayer || inert ? undefined : "pressed"}
      transition={motionTokens.spring.snappy}
      {...props}
      aria-disabled={loading || props["aria-disabled"] || undefined}
      onClick={loading ? (event) => event.preventDefault() : onClick}
    >
      <AnimatePresence initial={false}>
        {loading ? (
          <motion.span
            key="loader"
            className={styles.loader}
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? fadeOut : { ...iconOut, scale: 0.8 }}
            transition={reduceMotion ? { duration: 0 } : iconEnter}
          >
            <span className={styles.spinner} />
          </motion.span>
        ) : null}
      </AnimatePresence>
      <motion.span
        className={[styles.labelSlot, loading ? styles.loadingLabel : ""].filter(Boolean).join(" ")}
        style={{ width }}
      >
        <span ref={contentRef} className={styles.labelContent}>
          <AnimatePresence mode="popLayout" initial={false}>
            <LabelPhase key={key} icon={!/\S/.test(key.replace(/<[^>]*>/g, ""))} reduced={reduceMotion}>
              {children}
            </LabelPhase>
          </AnimatePresence>
        </span>
      </motion.span>
    </motion.button>
  );
});

Button.displayName = "Button";

export default Button;

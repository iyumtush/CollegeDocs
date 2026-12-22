import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { motionTokens } from "../lib/motion-tokens";
import styles from "./animated-counter.module.css";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const reveal = motionTokens.spring.smooth;
const presence = {
  initial: { width: 0, opacity: 0 },
  animate: { width: "auto", opacity: 1 },
  exit: { width: 0, opacity: 0 },
};

/** Split a formatted number into columns keyed by place value. */
function partsFor(value, decimals, locale) {
  const safeVal = Number.isFinite(Number(value)) ? Number(value) : 0;
  const parts = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    numberingSystem: "latn",
  }).formatToParts(safeVal);

  let place = parts.reduce(
    (count, part) => count + (part.type === "integer" ? part.value.length : 0),
    0
  );
  let fraction = 0;
  let order = 0;
  return parts.flatMap((part, index) => {
    if (part.type === "integer") {
      return [...part.value].map((char) => ({
        key: `i${--place}`,
        digit: Number(char),
        order: order++,
      }));
    }
    if (part.type === "fraction") {
      return [...part.value].map((char) => ({
        key: `f${fraction++}`,
        digit: Number(char),
        order: order++,
      }));
    }
    return [
      {
        key: part.type === "group" ? `g${place}` : part.type === "decimal" ? "d" : `${part.type}${index}`,
        text: part.value,
      },
    ];
  });
}

function Glyph({ position, digit, base }) {
  const offset = useTransform(
    position,
    (current) => ((((digit - current) % base) + base * 1.5) % base) - base / 2
  );
  const y = useTransform(offset, (current) => `${current}em`);
  const opacity = useTransform(offset, (current) => {
    const distance = Math.abs(current);
    return distance >= 1 ? 0 : 1 - distance * distance;
  });
  return (
    <motion.span className={styles.glyph} aria-hidden="true" style={{ y, opacity }}>
      {digit}
    </motion.span>
  );
}

function DigitFaces({ position, base = 10 }) {
  return DIGITS.slice(0, base).map((item) => (
    <Glyph key={item} position={position} digit={item} base={base} />
  ));
}

function useRollDirection(value) {
  const [last, setLast] = useState({ value, direction: 1 });
  if (last.value !== value) {
    setLast({ value, direction: value < last.value ? -1 : 1 });
  }
  return last.direction;
}

function turn(position, state, { digit, direction, reduced, base = 10, delay = 0, transition }) {
  if (state.digit === digit) {
    if (reduced && (position.isAnimating() || position.get() !== state.target)) {
      position.jump(state.target);
    }
    state.revealed = true;
    return;
  }
  state.target +=
    direction < 0 && state.revealed
      ? -((state.digit - digit + base) % base)
      : (digit - state.digit + base) % base;
  state.digit = digit;
  if (reduced) {
    position.jump(state.target);
  } else {
    animate(
      position,
      state.target,
      state.revealed ? transition ?? motionTokens.spring.smooth : { ...reveal, delay }
    );
  }
  state.revealed = true;
}

function RollingDigit({ digit, direction, armed, reduced = false, base = 10, delay = 0, transition }) {
  const position = useMotionValue(armed ? 0 : digit);
  const wheel = useRef({ digit: armed ? 0 : digit, target: armed ? 0 : digit, revealed: !armed });
  useEffect(() => {
    if (!armed) {
      turn(position, wheel.current, { digit, direction, reduced, base, delay, transition });
    }
  }, [armed, base, delay, digit, direction, position, reduced, transition]);
  return (
    <>
      <span className={styles.sizer}>{digit}</span>
      <DigitFaces position={position} base={base} />
    </>
  );
}

function Column(props) {
  return (
    <motion.span
      className={styles.column}
      {...presence}
      transition={props.reduced ? { duration: 0 } : props.transition ?? motionTokens.spring.morph}
    >
      <RollingDigit {...props} />
    </motion.span>
  );
}

/**
 * Ported from Arc UI (https://uiarc.dev/r/animated-counter.json).
 * Smooth rolling digit wheel that inherits surrounding typography & color.
 */
export function AnimatedCounter({
  value = 0,
  label,
  prefix = "",
  suffix = "",
  decimals = 0,
  animateOnView = false,
  locale = "en-US",
  className = "",
  transition,
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduceMotion = !!useReducedMotion();
  const numericValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  const direction = useRollDirection(numericValue);
  const parts = partsFor(numericValue, decimals, locale);
  const text = `${prefix}${parts.map((part) => ("text" in part ? part.text : part.digit)).join("")}${suffix}`;
  const armed = animateOnView && !inView;

  return (
    <span ref={ref} className={`${styles.counter} ${className}`.trim()}>
      {label && <span className={styles.label}>{label}</span>}
      <span className={styles.srOnly}>{text}</span>
      <span className={styles.value} aria-hidden="true">
        {prefix && <span className={styles.symbol}>{prefix}</span>}
        <AnimatePresence initial={false}>
          {parts.map((part) =>
            "digit" in part ? (
              <Column
                key={part.key}
                transition={transition}
                digit={part.digit}
                direction={direction}
                armed={armed}
                delay={0}
                reduced={reduceMotion}
              />
            ) : (
              <motion.span
                key={part.key}
                className={styles.symbol}
                {...presence}
                transition={reduceMotion ? { duration: 0 } : transition ?? motionTokens.spring.morph}
              >
                {part.text}
              </motion.span>
            )
          )}
        </AnimatePresence>
        {suffix && <span className={styles.symbol}>{suffix}</span>}
      </span>
    </span>
  );
}

export default AnimatedCounter;

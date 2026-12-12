import { useEffect, useRef, useState } from "react";

/** Animates a number from 0 to `value` once it's known. */
export default function CountUp({ value, format = (n: number) => String(Math.round(n)), ms = 900 }: { value: number; format?: (n: number) => string; ms?: number }) {
  const [n, setN] = useState(0); const from = useRef(0);
  useEffect(() => {
    const start = performance.now(); const a = from.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(value); from.current = value; return; }
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms); const e = 1 - Math.pow(1 - k, 3);
      setN(a + (value - a) * e); if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{format(n)}</>;
}

import { useCallback, useEffect, useRef } from "react";

// Run a callback at most once during each delay window.
export default function useThrottle(callback, delay = 500) {
  const callbackRef = useRef(callback);
  const lastRunRef = useRef(0);
  const timerRef = useRef(null);

  // Keep the latest callback without changing the throttled function.
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  return useCallback((...args) => {
    const remaining = delay - (Date.now() - lastRunRef.current);

    if (remaining <= 0) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      lastRunRef.current = Date.now();
      callbackRef.current(...args);
      return;
    }

    // Keep only one delayed call while events keep firing.
    if (!timerRef.current) {
      timerRef.current = setTimeout(() => {
        lastRunRef.current = Date.now();
        timerRef.current = null;
        callbackRef.current(...args);
      }, remaining);
    }
  }, [delay]);
}

"use client";

import { useEffect, useRef } from "react";

/**
 * Runs `callback` immediately and on `delayMs` only while the tab is visible,
 * preventing background tabs from hammering host/DB polling endpoints.
 */
export function useVisibleInterval(
  callback: () => void | Promise<void>,
  delayMs: number,
  enabled = true,
): void {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    const invoke = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void savedCallback.current();
    };

    invoke();
    const id = setInterval(invoke, delayMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        invoke();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [delayMs, enabled]);
}


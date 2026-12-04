import { useEffect, useRef } from "react";

/**
 * Runs `effect` once, when the component first appears (and its cleanup when it goes away).
 * For start up work such as loading a screen's data. The latest `effect` is kept in a ref,
 * so it may use any props or state without making the effect re-run.
 */
export function useOnMount(effect: () => void | (() => void)) {
  const latest = useRef(effect);
  useEffect(() => latest.current(), []);
}

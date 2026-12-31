import { onCleanup, onMount } from "solid-js";

/** A TV nobody touches would go dark. The browser drops the request whenever the page is hidden. */
export function keepScreenOn(): void {
  let lock: WakeLockSentinel | undefined;
  const request = (): void => {
    if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
    navigator.wakeLock.request("screen").then((sentinel) => { lock = sentinel; }, () => undefined);
  };
  onMount(() => {
    request();
    document.addEventListener("visibilitychange", request);
  });
  onCleanup(() => {
    document.removeEventListener("visibilitychange", request);
    void lock?.release();
  });
}

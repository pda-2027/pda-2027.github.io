const CHECK_MS = 60_000;
const RELOADED_FOR = "pda-reloaded-for";

/** A phone can keep the page open for days. This brings it up to date once a newer one is published. */
export function keepNewestVersion(reload: () => void = () => location.reload()): () => void {
  const check = (): void => void reloadIfOld(reload);
  const checkOnReturn = (): void => {
    if (document.visibilityState === "visible") check();
  };
  const timer = setInterval(check, CHECK_MS);
  document.addEventListener("visibilitychange", checkOnReturn);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", checkOnReturn);
  };
}

async function reloadIfOld(reload: () => void): Promise<void> {
  const newest = await readNewestVersion();
  const isOld = newest !== null && newest !== versionOf(document);
  // Once for each version, or a page that arrives late at one server would reload forever.
  if (!isOld || isBusy() || sessionStorage.getItem(RELOADED_FOR) === newest) return;
  sessionStorage.setItem(RELOADED_FOR, newest);
  reload();
}

async function readNewestVersion(): Promise<string | null> {
  try {
    const response = await fetch(location.pathname, { cache: "no-store" });
    return response.ok ? versionOf(new DOMParser().parseFromString(await response.text(), "text/html")) : null;
  } catch {
    return null;
  }
}

/** Every build gives its script a new name. */
function versionOf(page: Document): string | null {
  return page.querySelector("script[type=module]")?.getAttribute("src") ?? null;
}

/** Reloading would lose half-written text, or the words clock while it runs. */
function isBusy(): boolean {
  const fields = [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input:not([type=radio], [type=checkbox])")];
  const isWriting = fields.some(({ value }) => value !== "");
  return isWriting || document.querySelector("dialog[open], .timer[data-phase=running]") !== null;
}

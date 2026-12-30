import { createSignal, type Accessor } from "solid-js";

const PREFIX = "pda-";

/** Private browsing can block storage. The app then works the same, but forgets when it closes. */
function read(key: string): string {
  try {
    return localStorage.getItem(PREFIX + key) ?? "";
  } catch {
    return "";
  }
}

function write(key: string, value: string): void {
  try {
    if (value) localStorage.setItem(PREFIX + key, value);
    else localStorage.removeItem(PREFIX + key);
  } catch {
    // Nothing to do: it only lasts until the page closes.
  }
}

/** A signal this phone remembers. `initial` wins over what was saved. */
export function createSaved(key: string, initial = ""): [Accessor<string>, (value: string) => void] {
  const [value, setValue] = createSignal(initial || read(key));
  const save = (next: string): void => {
    write(key, next);
    setValue(next);
  };
  if (initial) write(key, initial);
  return [value, save];
}

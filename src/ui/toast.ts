import { createSignal } from "solid-js";

const VISIBLE_MS = 3500;
const [text, setText] = createSignal("");
let timer: ReturnType<typeof setTimeout> | undefined;

export const toastText = text;

export function showToast(message: string): void {
  clearTimeout(timer);
  setText(message);
  timer = setTimeout(() => setText(""), VISIBLE_MS);
}

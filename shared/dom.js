/** Creates an element. Text goes in as text, never as HTML. */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null));
  return node;
}

export function button(id, text, onclick, className = "btn") {
  return el("button", { type: "button", id, className, textContent: text, onclick });
}

/** Swaps the content but keeps the keyboard focus where it was. */
export function redraw(box, children) {
  const focused = box.contains(document.activeElement) ? document.activeElement.id : "";
  box.replaceChildren(...children.filter((child) => child !== null));
  if (focused) document.getElementById(focused)?.focus();
}

export function toast(text) {
  document.dispatchEvent(new CustomEvent("pda:toast", { detail: text }));
}

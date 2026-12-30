import { For, type JSX } from "solid-js";

// The 7 is already there, hanging behind the 6, waiting for midnight.
const DIGITS = [
  { name: "one", shape: "d2", place: "translate(12 52)" },
  { name: "two", shape: "d0", place: "translate(116 52)" },
  { name: "three", shape: "d2", place: "translate(220 52)" },
  { name: "waiting", shape: "d7", place: "translate(384 46) rotate(10)" },
  { name: "old", shape: "d6", place: "translate(322 52)" },
  { name: "new", shape: "d7", place: "translate(322 52)" },
] as const;
const LAYERS = ["depth", "edge", "face", "lights", "glint"] as const;

export function Marquee(): JSX.Element {
  return (
    <svg class="marquee" viewBox="0 0 484 200" aria-hidden="true">
      <defs>
        <path id="d2" d="M20 48C20 8 82 8 82 48C82 78 26 92 20 122H84"/>
        <path id="d0" pathLength="252" d="M50 18C86 18 86 122 50 122C14 122 14 18 50 18Z"/>
        <path id="d6" d="M74 18C40 28 18 58 18 90A32 32 0 1 0 82 90A32 32 0 0 0 39 60"/>
        <path id="d7" d="M16 20H86C72 52 52 84 46 124"/>
      </defs>
      <path class="ropes" d="M38 -60V62M82 -60V62M146 -60V62M166 -60V62M246 -60V62M290 -60V62M382 -60V62M408 -60V60M462 -60V66"/>
      <For each={DIGITS}>
        {({ name, shape, place }) => (
          <g class={`digit ${name}`} transform={place}>
            <For each={LAYERS}>{(layer) => <use href={`#${shape}`} class={layer} />}</For>
          </g>
        )}
      </For>
    </svg>
  );
}

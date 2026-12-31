import { createMemo, type JSX } from "solid-js";
import { encode } from "uqr";

const QUIET_ZONE = 2;

export function QrCode(props: { readonly text: string; readonly label: string }): JSX.Element {
  const code = createMemo(() => encode(props.text, { ecc: "M", border: QUIET_ZONE }));
  const path = (): string => code().data.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
  return <svg class="qr" viewBox={`0 0 ${code().size} ${code().size}`} role="img" aria-label={props.label} shape-rendering="crispEdges"><path d={path()} /></svg>;
}

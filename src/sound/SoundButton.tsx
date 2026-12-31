import type { JSX } from "solid-js";
import { useSound } from "./sound.ts";

export function SoundButton(): JSX.Element {
  const sound = useSound();
  return <button type="button" class="chip" id="sound" aria-pressed={sound.isOn()} onClick={() => sound.toggle()}>{sound.isOn() ? "Desligar o som" : "Ligar o som"}</button>;
}

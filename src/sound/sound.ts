import { createContext, createSignal, onCleanup, onMount, useContext, type Accessor } from "solid-js";
import { createSaved } from "../storage.ts";
import type { Cue } from "./cues.ts";
import { playCue } from "./synth.ts";

export interface Sound {
  /** Whether the show can be heard on this device right now. */
  readonly isOn: Accessor<boolean>;
  toggle(): void;
  play(cue: Cue): void;
}

/** Silent until someone turns it on, or thirteen phones would play at once. */
export function createSound(): Sound {
  const [wanted, setWanted] = createSaved("sound");
  const [isAwake, setIsAwake] = createSignal(false);
  let context: AudioContext | undefined;

  /** Browsers only allow sound after a tap on the page. */
  const wake = async (): Promise<void> => {
    if (!wanted() || typeof AudioContext === "undefined") return;
    context ??= createLoudContext();
    await context.resume();
    setIsAwake(context.state === "running");
  };
  const wakeOnTap = (): void => void wake();
  onMount(() => document.addEventListener("click", wakeOnTap));
  onCleanup(() => {
    document.removeEventListener("click", wakeOnTap);
    void context?.close();
  });

  const isOn = (): boolean => wanted() !== "" && isAwake();
  const play = (cue: Cue): void => {
    if (context && isOn()) playCue(context, cue);
  };
  const toggle = (): void => {
    if (isOn()) return setWanted("");
    setWanted("on");
    void wake().then(() => play("start"));
  };
  return { isOn, toggle, play };
}

/** On an iPhone the show is heard even with the silent switch on, as a video would be. */
function createLoudContext(): AudioContext {
  const { audioSession } = navigator as Navigator & { readonly audioSession?: { type: string } };
  if (audioSession) audioSession.type = "playback";
  return new AudioContext();
}

export const SoundContext = createContext<Sound>();

export function useSound(): Sound {
  const sound = useContext(SoundContext);
  if (!sound) throw new Error("useSound needs a SoundContext");
  return sound;
}

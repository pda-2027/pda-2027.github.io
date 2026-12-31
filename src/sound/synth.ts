import type { Cue } from "./cues.ts";

interface Note {
  readonly wave: OscillatorType;
  readonly from: number;
  /** The pitch it slides to, when it does not stay. */
  readonly to?: number;
  readonly at: number;
  readonly length: number;
  readonly volume: number;
}

const FANFARE = [523, 659, 784, 1047];

const NOTES: Readonly<Record<Exclude<Cue, "roll">, readonly Note[]>> = {
  start: [bell(660, 0), bell(880, 0.12)],
  buzz: [{ wave: "sawtooth", from: 196, at: 0, length: 0.55, volume: 0.35 }, { wave: "square", from: 147, at: 0, length: 0.55, volume: 0.25 }],
  right: [bell(784, 0), bell(988, 0.1), bell(1319, 0.2, 0.7)],
  wrong: [{ wave: "sawtooth", from: 220, to: 98, at: 0, length: 0.6, volume: 0.3 }],
  reveal: [bell(523, 0, 0.9), bell(784, 0, 0.9), bell(1047, 0, 0.9)],
  fanfare: [...FANFARE.map((pitch, index) => brass(pitch, index * 0.16, 0.2)), ...FANFARE.map((pitch) => brass(pitch, 0.7, 1.4, 0.13))],
  tick: [{ wave: "square", from: 1200, at: 0, length: 0.05, volume: 0.2 }],
  over: [{ wave: "square", from: 330, to: 247, at: 0, length: 0.9, volume: 0.3 }],
};
const ROLL_SECONDS = 1.6;
const HITS_PER_SECOND = 22;

/** Every sound of the show is made here, so there is nothing to download. */
export function playCue(context: AudioContext, cue: Cue): void {
  if (cue === "roll") rollDrums(context);
  else NOTES[cue].forEach((note) => playNote(context, note));
}

function bell(from: number, at: number, length = 0.35): Note {
  return { wave: "triangle", from, at, length, volume: 0.35 };
}

function brass(from: number, at: number, length: number, volume = 0.22): Note {
  return { wave: "sawtooth", from, at, length, volume };
}

function playNote(context: AudioContext, { wave, from, to = from, at, length, volume }: Note): void {
  const start = context.currentTime + at;
  const oscillator = new OscillatorNode(context, { type: wave, frequency: from });
  oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  oscillator.connect(fade(context, start, length, volume));
  oscillator.start(start);
  oscillator.stop(start + length);
}

/** Short noises that get louder, until the reveal. */
function rollDrums(context: AudioContext): void {
  const noise = createNoise(context);
  const hits = Math.floor(ROLL_SECONDS * HITS_PER_SECOND);
  for (let hit = 0; hit < hits; hit += 1) {
    const start = context.currentTime + hit / HITS_PER_SECOND;
    const drum = new AudioBufferSourceNode(context, { buffer: noise, playbackRate: 0.35 });
    drum.connect(fade(context, start, 0.06, 0.12 + 0.35 * (hit / hits)));
    drum.start(start);
  }
}

function createNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.1), context.sampleRate);
  buffer.getChannelData(0).forEach((_, index, samples) => { samples[index] = Math.random() * 2 - 1; });
  return buffer;
}

function fade(context: AudioContext, start: number, length: number, volume: number): GainNode {
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  gain.connect(context.destination);
  return gain;
}

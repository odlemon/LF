/**
 * A soft two-note chime synthesised with the Web Audio API, so no audio file is shipped.
 *
 * Browsers keep audio suspended until the user interacts with the page, so the context is
 * created and resumed on the first pointer, key or touch gesture; a chime that is still
 * blocked is skipped without throwing.
 */

let context: AudioContext | null = null;
let unlockInstalled = false;

function getContext(): AudioContext | null {
  if (context) return context;
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    context = new Ctor();
  } catch {
    context = null;
  }
  return context;
}

/** Call once from a mounted component. Resumes audio on the first user gesture, then stops listening. */
export function installChimeUnlock(): void {
  if (unlockInstalled || typeof window === "undefined") return;
  unlockInstalled = true;
  const events = ["pointerdown", "keydown", "touchstart"] as const;
  const unlock = () => {
    const ctx = getContext();
    if (!ctx) return;
    const done = () => {
      for (const type of events) window.removeEventListener(type, unlock, true);
    };
    if (ctx.state === "running") {
      done();
      return;
    }
    ctx.resume().then(done, () => undefined);
  };
  for (const type of events) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
}

const NOTES = [
  { frequency: 880, offset: 0, peak: 0.12 }, // A5
  { frequency: 1318.51, offset: 0.12, peak: 0.1 }, // E6
];
const NOTE_LENGTH = 0.34;

/**
 * Plays the chime. Returns false when audio is unavailable or still blocked by the browser,
 * so callers never have to handle an exception.
 */
export function playChime(): boolean {
  try {
    const ctx = getContext();
    if (!ctx || ctx.state !== "running") {
      // Scheduling on a suspended context would play the chime later, at an unexpected time.
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
      return false;
    }
    const master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    const base = ctx.currentTime + 0.02;

    for (const note of NOTES) {
      const start = base + note.offset;
      const body = ctx.createOscillator();
      body.type = "sine";
      body.frequency.setValueAtTime(note.frequency, start);

      // A quiet octave overtone gives the tone a little bell-like warmth.
      const overtone = ctx.createOscillator();
      overtone.type = "sine";
      overtone.frequency.setValueAtTime(note.frequency * 2, start);
      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = 0.2;

      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(note.peak, start + 0.02);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_LENGTH);

      body.connect(envelope);
      overtone.connect(overtoneGain);
      overtoneGain.connect(envelope);
      envelope.connect(master);

      body.start(start);
      overtone.start(start);
      body.stop(start + NOTE_LENGTH + 0.02);
      overtone.stop(start + NOTE_LENGTH + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}

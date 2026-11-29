import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SOUND_STORAGE_KEY,
  readSoundEnabled,
  shouldChime,
  writeSoundEnabled,
} from "./preferences.ts";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

const liveStream = {
  isNew: true,
  primed: true,
  read: false,
  passesFilter: true,
  fromStream: true,
  soundEnabled: true,
};

describe("sound preference storage", () => {
  it("defaults to on when nothing is stored", () => {
    assert.equal(readSoundEnabled(fakeStorage()), true);
  });

  it("reads off only for the explicit off value", () => {
    assert.equal(readSoundEnabled(fakeStorage({ [SOUND_STORAGE_KEY]: "off" })), false);
    assert.equal(readSoundEnabled(fakeStorage({ [SOUND_STORAGE_KEY]: "on" })), true);
    assert.equal(readSoundEnabled(fakeStorage({ [SOUND_STORAGE_KEY]: "garbage" })), true);
  });

  it("falls back to on when storage throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => undefined,
    };
    assert.equal(readSoundEnabled(broken), true);
  });

  it("falls back to on when there is no storage (server render)", () => {
    assert.equal(readSoundEnabled(null), true);
  });

  it("writes on and off under the shared key", () => {
    const storage = fakeStorage();
    writeSoundEnabled(false, storage);
    assert.equal(storage.data.get(SOUND_STORAGE_KEY), "off");
    assert.equal(readSoundEnabled(storage), false);
    writeSoundEnabled(true, storage);
    assert.equal(storage.data.get(SOUND_STORAGE_KEY), "on");
    assert.equal(readSoundEnabled(storage), true);
  });

  it("does not throw when writing to blocked storage", () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    assert.doesNotThrow(() => writeSoundEnabled(false, broken));
  });
});

describe("shouldChime", () => {
  it("chimes for a new, unread, live notification from the stream with sound on", () => {
    assert.equal(shouldChime(liveStream), true);
  });

  it("does not chime when sound is muted", () => {
    assert.equal(shouldChime({ ...liveStream, soundEnabled: false }), false);
  });

  it("does not chime for the initial list load (not yet primed)", () => {
    assert.equal(shouldChime({ ...liveStream, primed: false }), false);
  });

  it("does not chime for an already known notification", () => {
    assert.equal(shouldChime({ ...liveStream, isNew: false }), false);
  });

  it("does not chime for a notification that is already read", () => {
    assert.equal(shouldChime({ ...liveStream, read: true }), false);
  });

  it("does not chime for a notification the toast filter rejects", () => {
    assert.equal(shouldChime({ ...liveStream, passesFilter: false }), false);
  });

  it("does not chime for a notification relayed from another tab", () => {
    assert.equal(shouldChime({ ...liveStream, fromStream: false }), false);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CHIMED_STORAGE_KEY,
  CHIME_CLAIM_TTL_MS,
  claimChime,
  pollChimeCandidates,
} from "./chimeDedupe.ts";

function sharedStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe("claimChime", () => {
  it("lets the first claim of an id chime and refuses every later claim across tabs", () => {
    const storage = sharedStorage();
    const tabA = new Set<string>();
    const tabB = new Set<string>();
    // Tab A receives n1 on the stream.
    assert.equal(claimChime(["n1"], storage, 1000, tabA), true);
    // Tab B's poll finds n1 too: no second chime.
    assert.equal(claimChime(["n1"], storage, 2000, tabB), false);
    // Tab A's own poll later finds it: still no chime.
    assert.equal(claimChime(["n1"], storage, 3000, tabA), false);
  });

  it("chimes once for a poll that finds several new ids, even if some were already claimed", () => {
    const storage = sharedStorage();
    assert.equal(claimChime(["n1"], storage, 1000, new Set()), true);
    assert.equal(claimChime(["n1", "n2", "n2"], storage, 2000, new Set()), true);
    assert.equal(claimChime(["n2"], storage, 3000, new Set()), false);
  });

  it("never chimes twice in one tab when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const tab = new Set<string>();
    assert.equal(claimChime(["n1"], blocked, 1000, tab), true);
    assert.equal(claimChime(["n1"], blocked, 2000, tab), false);
  });

  it("forgets claims after the retention window and ignores corrupt storage", () => {
    const storage = sharedStorage();
    claimChime(["old"], storage, 0, new Set());
    claimChime(["new"], storage, CHIME_CLAIM_TTL_MS + 1, new Set());
    assert.deepEqual(Object.keys(JSON.parse(storage.data.get(CHIMED_STORAGE_KEY) ?? "{}")), ["new"]);

    storage.data.set(CHIMED_STORAGE_KEY, "not json");
    assert.equal(claimChime(["n9"], storage, 5, new Set()), true);
  });

  it("does nothing for no ids", () => {
    assert.equal(claimChime([], sharedStorage(), 0, new Set()), false);
  });
});

describe("pollChimeCandidates", () => {
  const polled = [
    { id: "seen", read: false },
    { id: "fresh", read: false },
    { id: "read", read: true },
    { id: "filtered", read: false },
  ];

  it("returns only unread ids the tab has not seen and the surface accepts", () => {
    assert.deepEqual(
      pollChimeCandidates(polled, new Set(["seen"]), true, (n) => n.id !== "filtered"),
      ["fresh"]
    );
  });

  it("returns nothing before the first list has loaded", () => {
    assert.deepEqual(pollChimeCandidates(polled, new Set(), false), []);
  });
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { findParentWithGuideline, parentGuidelineNoticeText, MAX_PARENT_DEPTH } from "./parentGuidelineNotice.ts";

const chain = (parents: Record<string, [string, string | null]>, terms: Record<string, number>) => ({
  parentOf: async (uid: string) => (parents[uid] ? { parentClientProfileUid: parents[uid][0], parentClientName: parents[uid][1] } : null),
  termCount: async (uid: string) => terms[uid] ?? 0,
});

test("names the direct parent when it has a guideline in force", async () => {
  const notice = await findParentWithGuideline("child", chain({ child: ["p", "Aldridge"] }, { p: 17 }));
  assert.deepEqual(notice, { parentClientProfileUid: "p", parentClientName: "Aldridge" });
  assert.equal(parentGuidelineNoticeText("Aldridge"), "Parent client Aldridge has a guideline in force; its terms are not applied to this client automatically.");
});

test("walks up to the nearest ancestor that has terms", async () => {
  const notice = await findParentWithGuideline("c", chain({ c: ["b", "B"], b: ["a", "A"] }, { a: 2 }));
  assert.equal(notice?.parentClientName, "A");
});

test("no notice for a top-level client or when no ancestor has terms", async () => {
  assert.equal(await findParentWithGuideline("top", chain({}, {})), null);
  assert.equal(await findParentWithGuideline("c", chain({ c: ["p", "P"] }, {})), null);
});

test("a loop stops without a notice", async () => {
  assert.equal(await findParentWithGuideline("a", chain({ a: ["b", "B"], b: ["a", "A"] }, {})), null);
});

test("a very long chain stops at the depth limit", async () => {
  const parents: Record<string, [string, string | null]> = {};
  for (let i = 0; i < MAX_PARENT_DEPTH + 5; i += 1) parents[`n${i}`] = [`n${i + 1}`, `N${i + 1}`];
  assert.equal(await findParentWithGuideline("n0", chain(parents, { [`n${MAX_PARENT_DEPTH + 3}`]: 4 })), null);
});

test("a missing parent name still gives a readable notice", async () => {
  const notice = await findParentWithGuideline("c", chain({ c: ["p", null] }, { p: 1 }));
  assert.equal(notice?.parentClientName, "the parent client");
});

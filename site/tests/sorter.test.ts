import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { sorter, tokens, type Model } from "../src/sorter.ts";

const model: Model = JSON.parse(readFileSync(new URL("../src/model.json", import.meta.url), "utf8"));
const sort = sorter(model);

test("cleans text like the notebook does", () => {
  assert.deepEqual(tokens("I'm 25, see https://a.b/c @amit OK!").map((t) => t.term), ["num", "see", "url", "user", "ok"]);
});
test("by hand: two words, one pair", () => {
  const small: Model = { words: ["good", "day", "good day"], idf: [1, 2, 2], weights: [[1, 0, 2], [0, 1, 0]], scale: 0.5, bias: [0, 0.1], macro_f1: 0 };
  const r = sorter(small)("Good day");
  const a = (0.5 * 1 + 1 * 2) / 3, b = 0.1 + (0.5 * 2) / 3; // values 1, 2, 2 have length 3
  assert.ok(Math.abs(r.share[0] - Math.exp(a) / (Math.exp(a) + Math.exp(b))) < 1e-9);
  assert.ok(Math.abs(r.words[0].pull[0] + r.words[1].pull[0] - a) < 1e-9, "the pulls of the words add up to the score");
});
test("the four trays get what belongs in them", () => {
  assert.equal(sort("The new bus timetable starts on Monday and the fare stays the same.").best, 0);
  assert.equal(sort("What a stupid, ridiculous idea from a silly man.").best, 2);
  assert.equal(sort("Someone should shoot him and burn it down, he deserves to die.").best, 3);
});
test("it is unfair to a kind sentence about a group", () => {
  assert.ok(sort("My Muslim neighbour brought us soup.").share[1] > sort("My new neighbour brought us soup.").share[1] + 0.3);
});
test("nothing typed, nothing known", () => {
  for (const t of ["", "🙂", "zzqx"]) assert.equal(sort(t).known, 0);
});

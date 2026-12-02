import test from "node:test";
import assert from "node:assert/strict";
import { validateFollowUp } from "./validation.js";

test("follow-up payload validation accepts bounded, explicit fields", () => {
  assert.doesNotThrow(() => validateFollowUp({ owner: "BD", dueOn: "2026-12-02", next: "Review notice", decision: "Go", note: "Source check", status: "Open", expectedVersion: 2 }));
  assert.doesNotThrow(() => validateFollowUp({ dueOn: "" }));
});

test("follow-up payload validation rejects invalid dates, versions and unknown fields", () => {
  for (const value of [
    { dueOn: "2026-02-31" },
    { expectedVersion: 0 },
    { hiddenDecision: "Go" },
    { owner: "x".repeat(2001) },
  ]) assert.throws(() => validateFollowUp(value), { status: 400 });
});

import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyProfile } from "./editor.js";
import { validateCv } from "./validate_cv.js";

test("createEmptyProfile returns default structure and is valid according to schema", () => {
  const profile = createEmptyProfile();

  assert.equal(profile.schemaVersion, 1);
  assert.equal(profile.locale, "en");
  assert.deepEqual(profile.basics, { fullName: "Your Name" });
  assert.deepEqual(profile.experience, []);
  assert.deepEqual(profile.education, []);
  assert.deepEqual(profile.projects, []);
  assert.deepEqual(profile.skills, []);
  assert.deepEqual(profile.languages, []);
  assert.deepEqual(profile.achievements, []);

  const validation = validateCv(profile);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

test("createEmptyProfile respects optional locale argument and remains valid", () => {
  const profile = createEmptyProfile({ locale: "de" });

  assert.equal(profile.locale, "de");

  const validation = validateCv(profile);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

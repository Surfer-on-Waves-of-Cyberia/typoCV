import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyProfile, updateBasics, updateProfileField } from "./editor.js";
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

test("updateBasics immutably updates basics and nested fields without mutating input profile", () => {
  const profile = createEmptyProfile();
  const originalProfileSnapshot = JSON.stringify(profile);

  const updated = updateBasics(profile, {
    fullName: "Jane Doe",
    currentRole: "Software Engineer",
    address: {
      city: "Berlin",
      country: "Germany"
    }
  });

  // Verify input profile was not mutated
  assert.equal(JSON.stringify(profile), originalProfileSnapshot);
  assert.equal(profile.basics.fullName, "Your Name");
  assert.equal(profile.basics.city, undefined);

  // Verify updated profile has new values and maintains other fields
  assert.equal(updated.basics.fullName, "Jane Doe");
  assert.equal(updated.basics.currentRole, "Software Engineer");
  assert.deepEqual(updated.basics.address, { city: "Berlin", country: "Germany" });
  assert.equal(updated.locale, "en");
  assert.deepEqual(updated.experience, []);

  const validation = validateCv(updated);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

test("updateProfileField immutably updates top-level and nested paths", () => {
  const profile = createEmptyProfile();

  const p1 = updateProfileField(profile, "locale", "de");
  assert.equal(p1.locale, "de");
  assert.equal(profile.locale, "en"); // input unmutated

  const p2 = updateProfileField(p1, "basics.fullName", "Dr. Jane Doe");
  assert.equal(p2.basics.fullName, "Dr. Jane Doe");

  const p3 = updateProfileField(p2, "basics.address.city", "Munich");
  assert.equal(p3.basics.address.city, "Munich");

  const validation = validateCv(p3);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

test("updateProfileField and updateBasics throw errors on unknown/invalid paths or inputs", () => {
  const profile = createEmptyProfile();

  assert.throws(() => {
    updateProfileField(profile, "nonexistent.path", "value");
  }, /Unknown or invalid profile path/);

  assert.throws(() => {
    updateProfileField(profile, "basics.invalidField", "value");
  }, /Unknown or invalid profile path/);

  assert.throws(() => {
    updateBasics(null, { fullName: "Test" });
  }, /Invalid profile provided/);
});


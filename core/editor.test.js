import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyProfile, updateBasics, updateProfileField, addItem, removeItem } from "./editor.js";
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

test("addItem adds items across sections immutably and produces schema-valid profiles", () => {
  let profile = createEmptyProfile();
  const snapshot = JSON.stringify(profile);

  // Add experience item
  const expItem = {
    id: "exp-1",
    visible: true,
    role: "Software Engineer",
    organization: "Acme Corp",
    date: "2023 - Present"
  };
  profile = addItem(profile, "experience", expItem);

  assert.equal(profile.experience.length, 1);
  assert.deepEqual(profile.experience[0], expItem);

  // Add education item
  const eduItem = {
    id: "edu-1",
    visible: true,
    degree: "B.Sc. Computer Science",
    institution: "University",
    date: "2019 - 2023"
  };
  profile = addItem(profile, "education", eduItem);

  // Add project item
  const projItem = {
    id: "proj-1",
    visible: true,
    title: "Awesome Project",
    date: "2022"
  };
  profile = addItem(profile, "projects", projItem);

  // Add skill item
  const skillItem = {
    id: "skill-1",
    visible: true,
    name: "JavaScript",
    level: "Expert"
  };
  profile = addItem(profile, "skills", skillItem);

  // Add language item
  const langItem = {
    id: "lang-1",
    visible: true,
    name: "English",
    level: "Native"
  };
  profile = addItem(profile, "languages", langItem);

  // Verify schema validity of accumulated profile
  const validation = validateCv(profile);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

test("addItem enforces unique IDs and validates inputs and sections", () => {
  const profile = createEmptyProfile();
  const item1 = { id: "item-1", visible: true, role: "Dev", organization: "Corp", date: "2023" };

  const p2 = addItem(profile, "experience", item1);

  // Duplicate ID throws error
  assert.throws(() => {
    addItem(p2, "experience", { id: "item-1", visible: true, role: "Other", organization: "Corp", date: "2024" });
  }, /already exists/);

  // Missing or empty ID throws error
  assert.throws(() => {
    addItem(p2, "experience", { visible: true, role: "Other", organization: "Corp", date: "2024" });
  }, /must include a valid non-empty string 'id'/);

  // Invalid section throws error
  assert.throws(() => {
    addItem(p2, "invalidSection", item1);
  }, /Invalid section provided/);

  // Invalid profile throws error
  assert.throws(() => {
    addItem(null, "experience", item1);
  }, /Invalid profile provided/);
});

test("removeItem removes items by ID across sections immutably and produces schema-valid profiles", () => {
  let profile = createEmptyProfile();
  const exp1 = { id: "exp-1", visible: true, role: "Dev", organization: "Corp", date: "2023" };
  const exp2 = { id: "exp-2", visible: true, role: "Senior Dev", organization: "Corp", date: "2024" };

  profile = addItem(profile, "experience", exp1);
  profile = addItem(profile, "experience", exp2);

  assert.equal(profile.experience.length, 2);

  const updated = removeItem(profile, "experience", "exp-1");

  // Verify input profile was unmutated
  assert.equal(profile.experience.length, 2);

  // Verify updated profile
  assert.equal(updated.experience.length, 1);
  assert.equal(updated.experience[0].id, "exp-2");

  const validation = validateCv(updated);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

test("removeItem handles missing IDs, invalid sections, and invalid profiles gracefully by throwing", () => {
  const profile = createEmptyProfile();

  assert.throws(() => {
    removeItem(profile, "experience", "non-existent");
  }, /not found/);

  assert.throws(() => {
    removeItem(profile, "badSection", "exp-1");
  }, /Invalid section provided/);

  assert.throws(() => {
    removeItem(null, "experience", "exp-1");
  }, /Invalid profile provided/);

  assert.throws(() => {
    removeItem(profile, "experience", "");
  }, /Invalid id provided/);
});



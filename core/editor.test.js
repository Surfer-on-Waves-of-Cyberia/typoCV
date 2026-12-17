import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyProfile, updateBasics, updateProfileField, addItem, removeItem, updateItem, reorderItem, getProfileSuggestions } from "./editor.js";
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

test("updateItem immutably updates item fields across sections and maintains schema validity", () => {
  let profile = createEmptyProfile();
  const expItem = {
    id: "exp-1",
    visible: true,
    role: "Developer",
    organization: "Tech Corp",
    date: "2022 - 2023"
  };
  profile = addItem(profile, "experience", expItem);
  const snapshot = JSON.stringify(profile);

  const updated = updateItem(profile, "experience", "exp-1", {
    role: "Senior Developer",
    location: "Remote"
  });

  // Verify immutability
  assert.equal(JSON.stringify(profile), snapshot);

  // Verify update applied correctly and id preserved
  assert.equal(updated.experience[0].id, "exp-1");
  assert.equal(updated.experience[0].role, "Senior Developer");
  assert.equal(updated.experience[0].organization, "Tech Corp");
  assert.equal(updated.experience[0].location, "Remote");

  const validation = validateCv(updated);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

test("updateItem throws errors on invalid profile, section, id, or missing item", () => {
  const profile = createEmptyProfile();

  assert.throws(() => {
    updateItem(null, "experience", "exp-1", { role: "New" });
  }, /Invalid profile provided/);

  assert.throws(() => {
    updateItem(profile, "invalidSection", "exp-1", { role: "New" });
  }, /Invalid section provided/);

  assert.throws(() => {
    updateItem(profile, "experience", "", { role: "New" });
  }, /Invalid id provided/);

  assert.throws(() => {
    updateItem(profile, "experience", "non-existent", { role: "New" });
  }, /not found/);

  assert.throws(() => {
    updateItem(profile, "experience", "exp-1", null);
  }, /Invalid updates provided/);
});

test("reorderItem immutably reorders items within sections and maintains schema validity", () => {
  let profile = createEmptyProfile();
  profile = addItem(profile, "skills", { id: "s1", visible: true, name: "JavaScript", level: "Expert" });
  profile = addItem(profile, "skills", { id: "s2", visible: true, name: "Python", level: "Advanced" });
  profile = addItem(profile, "skills", { id: "s3", visible: true, name: "Rust", level: "Intermediate" });

  const snapshot = JSON.stringify(profile);

  // Move s3 (index 2) to index 0
  const updated = reorderItem(profile, "skills", "s3", 0);

  // Verify immutability
  assert.equal(JSON.stringify(profile), snapshot);

  // Verify new order: s3, s1, s2
  assert.equal(updated.skills.length, 3);
  assert.equal(updated.skills[0].id, "s3");
  assert.equal(updated.skills[1].id, "s1");
  assert.equal(updated.skills[2].id, "s2");

  const validation = validateCv(updated);
  assert.equal(validation.valid, true, `Validation failed: ${JSON.stringify(validation.errors)}`);
});

test("getProfileSuggestions extracts unique sorted tags and locations across profile items", () => {
  const profile = {
    ...createEmptyProfile(),
    experience: [
      { id: "e1", visible: true, role: "Dev", organization: "A", date: "2023", location: "Berlin, Germany", tags: ["js", "vue"] },
      { id: "e2", visible: true, role: "Dev", organization: "B", date: "2024", location: "Remote", tags: ["js", "node"] }
    ],
    projects: [
      { id: "p1", visible: true, title: "Proj", date: "2024", location: "Berlin, Germany", tags: ["vue", "react"] }
    ]
  };

  const suggestions = getProfileSuggestions(profile);
  assert.deepEqual(suggestions.tags, ["js", "node", "react", "vue"]);
  assert.deepEqual(suggestions.locations, ["Berlin, Germany", "Remote"]);
});

test("editor operations reject invalid schema updates and preserve input profile immutability", () => {
  const profile = createEmptyProfile();
  const snapshot = JSON.stringify(profile);

  // 1. Invalid updateBasics: schema requires fullName to be a non-empty string, passing empty or invalid type
  assert.throws(() => {
    updateBasics(profile, { fullName: "" });
  }, /Validation failed/);

  // 2. Invalid updateProfileField: locale format mismatch
  assert.throws(() => {
    updateProfileField(profile, "locale", "INVALID_LOCALE");
  }, /Validation failed/);

  // 3. Invalid addItem: missing required fields in experience item (e.g. role, organization, date)
  assert.throws(() => {
    addItem(profile, "experience", { id: "exp-bad", visible: true });
  }, /Validation failed/);

  // 4. Invalid updateItem: removing or invalidating required properties
  let validProfile = addItem(profile, "skills", { id: "skill-1", visible: true, name: "JavaScript" });
  const validSnapshot = JSON.stringify(validProfile);

  assert.throws(() => {
    updateItem(validProfile, "skills", "skill-1", { name: "" });
  }, /Validation failed/);

  // Verify input profiles remain completely unmutated across all failed operations
  assert.equal(JSON.stringify(profile), snapshot);
  assert.equal(JSON.stringify(validProfile), validSnapshot);
});





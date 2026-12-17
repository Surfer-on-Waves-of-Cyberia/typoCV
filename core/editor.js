import { validateCv, formatValidationError } from "./validate_cv.js";

/**
 * Creates a valid, schema-aligned empty CV object.
 * Pure function: does not read files, access filesystem, or depend on CLI/UI.
 *
 * @param {Object} [options={}]
 * @param {string} [options.locale="en"]
 * @returns {Object} Valid CV data object
 */
export function createEmptyProfile(options = {}) {
  const locale = options.locale || "en";

  const profile = {
    schemaVersion: 1,
    locale,
    basics: {
      fullName: "Your Name"
    },
    experience: [],
    education: [],
    projects: [],
    skills: [],
    languages: [],
    achievements: []
  };

  const validation = validateCv(profile);
  if (!validation.valid) {
    const errorDetails = validation.errors.map(e => formatValidationError(e)).join("; ");
    throw new Error(`Validation failed for created profile: ${errorDetails}`);
  }

  return profile;
}

/**
 * Helper to validate an updated profile and throw clear schema errors if invalid.
 * @param {Object} profile
 */
function assertValidProfile(profile) {
  const validation = validateCv(profile);
  if (!validation.valid) {
    const errorDetails = validation.errors.map(e => formatValidationError(e)).join("; ");
    throw new Error(`Validation failed: ${errorDetails}`);
  }
}

/**
 * Immutably updates the basics object of a CV profile.
 * Pure function: does not mutate input profile or updates object.
 *
 * @param {Object} profile - CV profile object
 * @param {Object} updates - Partial or full updates for basics (supports nested objects like address, photo, links)
 * @returns {Object} New updated profile object
 */
export function updateBasics(profile, updates) {
  if (!profile || typeof profile !== "object") {
    throw new Error("Invalid profile provided to updateBasics");
  }
  if (!updates || typeof updates !== "object") {
    throw new Error("Invalid updates provided to updateBasics");
  }

  const currentBasics = profile.basics || {};
  const newBasics = { ...currentBasics };

  for (const [key, value] of Object.entries(updates)) {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      newBasics[key] = {
        ...(currentBasics[key] || {}),
        ...value
      };
    } else {
      newBasics[key] = value;
    }
  }

  const updated = {
    ...profile,
    basics: newBasics
  };

  assertValidProfile(updated);
  return updated;
}

/**
 * Immutably updates a profile field at a given path (e.g., "locale", "basics.fullName", "basics.address.city").
 * Pure function: does not mutate input profile. Throws an error for unknown or invalid paths.
 *
 * @param {Object} profile - CV profile object
 * @param {string|string[]} path - Dot-notation path string or array of segments
 * @param {any} value - New value to set
 * @returns {Object} New updated profile object
 */
export function updateProfileField(profile, path, value) {
  if (!profile || typeof profile !== "object") {
    throw new Error("Invalid profile provided to updateProfileField");
  }

  const segments = typeof path === "string" ? path.split(".") : path;
  if (!Array.isArray(segments) || segments.length === 0 || segments.some(s => !s || typeof s !== "string")) {
    throw new Error("Invalid path provided to updateProfileField");
  }

  const topKey = segments[0];
  const allowedTopKeys = [
    "schemaVersion",
    "locale",
    "basics",
    "experience",
    "education",
    "projects",
    "skills",
    "languages",
    "achievements"
  ];

  if (!allowedTopKeys.includes(topKey)) {
    throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
  }

  let updated;
  if (segments.length === 1) {
    updated = {
      ...profile,
      [topKey]: value
    };
  } else if (topKey === "basics") {
    const basics = profile.basics || {};
    const basicsSubKey = segments[1];
    const allowedBasicsKeys = ["fullName", "currentRole", "phone", "email", "photo", "address", "links"];

    if (!allowedBasicsKeys.includes(basicsSubKey)) {
      throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
    }

    if (segments.length === 2) {
      updated = {
        ...profile,
        basics: {
          ...basics,
          [basicsSubKey]: value
        }
      };
    } else if (basicsSubKey === "address") {
      const address = basics.address || {};
      const addrField = segments[2];
      const allowedAddressKeys = ["street", "postalCode", "city", "region", "country"];

      if (!allowedAddressKeys.includes(addrField) || segments.length > 3) {
        throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
      }

      updated = {
        ...profile,
        basics: {
          ...basics,
          address: {
            ...address,
            [addrField]: value
          }
        }
      };
    } else if (basicsSubKey === "photo") {
      const photo = basics.photo || {};
      const photoField = segments[2];
      const allowedPhotoKeys = ["path", "alt"];

      if (!allowedPhotoKeys.includes(photoField) || segments.length > 3) {
        throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
      }

      updated = {
        ...profile,
        basics: {
          ...basics,
          photo: {
            ...photo,
            [photoField]: value
          }
        }
      };
    } else {
      throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
    }
  } else {
    throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
  }

  assertValidProfile(updated);
  return updated;
}

/**
 * Immutably adds an item to a collection section in a CV profile.
 * Enforces unique IDs across the section and validates section name.
 * Pure function: does not mutate input profile or item.
 *
 * @param {Object} profile - CV profile object
 * @param {string} section - Collection section name ("education", "experience", "projects", "skills", "languages", "achievements")
 * @param {Object} item - Item object to add (must include a unique `id`)
 * @returns {Object} New updated profile object
 */
export function addItem(profile, section, item) {
  if (!profile || typeof profile !== "object") {
    throw new Error("Invalid profile provided to addItem");
  }

  const allowedSections = ["education", "experience", "projects", "skills", "languages", "achievements"];
  if (!allowedSections.includes(section)) {
    throw new Error(`Invalid section provided to addItem: ${section}`);
  }

  if (!item || typeof item !== "object") {
    throw new Error("Invalid item provided to addItem");
  }

  if (!item.id || typeof item.id !== "string" || item.id.trim() === "") {
    throw new Error("Item must include a valid non-empty string 'id'");
  }

  const currentList = Array.isArray(profile[section]) ? profile[section] : [];

  if (currentList.some(existing => existing.id === item.id)) {
    throw new Error(`Item with id "${item.id}" already exists in section "${section}"`);
  }

  const updated = {
    ...profile,
    [section]: [...currentList, { ...item }]
  };

  assertValidProfile(updated);
  return updated;
}

/**
 * Immutably removes an item by ID from a collection section in a CV profile.
 * Pure function: does not mutate input profile.
 *
 * @param {Object} profile - CV profile object
 * @param {string} section - Collection section name ("education", "experience", "projects", "skills", "languages", "achievements")
 * @param {string} id - ID of the item to remove
 * @returns {Object} New updated profile object
 */
export function removeItem(profile, section, id) {
  if (!profile || typeof profile !== "object") {
    throw new Error("Invalid profile provided to removeItem");
  }

  const allowedSections = ["education", "experience", "projects", "skills", "languages", "achievements"];
  if (!allowedSections.includes(section)) {
    throw new Error(`Invalid section provided to removeItem: ${section}`);
  }

  if (!id || typeof id !== "string" || id.trim() === "") {
    throw new Error("Invalid id provided to removeItem");
  }

  const currentList = Array.isArray(profile[section]) ? profile[section] : [];
  const index = currentList.findIndex(item => item.id === id);

  if (index === -1) {
    throw new Error(`Item with id "${id}" not found in section "${section}"`);
  }

  const updated = {
    ...profile,
    [section]: currentList.filter(item => item.id !== id)
  };

  assertValidProfile(updated);
  return updated;
}

/**
 * Immutably updates an existing item by ID within a collection section in a CV profile.
 * Supports partial updates (merges updates with existing item) and preserves ID.
 * Pure function: does not mutate input profile or updates object.
 *
 * @param {Object} profile - CV profile object
 * @param {string} section - Collection section name ("education", "experience", "projects", "skills", "languages", "achievements")
 * @param {string} id - ID of the item to update
 * @param {Object} updates - Partial or full property updates to apply to the item
 * @returns {Object} New updated profile object
 */
export function updateItem(profile, section, id, updates) {
  if (!profile || typeof profile !== "object") {
    throw new Error("Invalid profile provided to updateItem");
  }

  const allowedSections = ["education", "experience", "projects", "skills", "languages", "achievements"];
  if (!allowedSections.includes(section)) {
    throw new Error(`Invalid section provided to updateItem: ${section}`);
  }

  if (!id || typeof id !== "string" || id.trim() === "") {
    throw new Error("Invalid id provided to updateItem");
  }

  if (!updates || typeof updates !== "object") {
    throw new Error("Invalid updates provided to updateItem");
  }

  const currentList = Array.isArray(profile[section]) ? profile[section] : [];
  const index = currentList.findIndex(item => item.id === id);

  if (index === -1) {
    throw new Error(`Item with id "${id}" not found in section "${section}"`);
  }

  const existingItem = currentList[index];
  const updatedItem = {
    ...existingItem,
    ...updates,
    id: existingItem.id // Ensure ID cannot be overwritten accidentally
  };

  const newList = [...currentList];
  newList[index] = updatedItem;

  const updated = {
    ...profile,
    [section]: newList
  };

  assertValidProfile(updated);
  return updated;
}

/**
 * Immutably reorders an item within a collection section in a CV profile by moving it to a new index.
 * Pure function: does not mutate input profile.
 *
 * @param {Object} profile - CV profile object
 * @param {string} section - Collection section name ("education", "experience", "projects", "skills", "languages", "achievements")
 * @param {string} id - ID of the item to reorder
 * @param {number} newIndex - Target zero-based index for the item
 * @returns {Object} New updated profile object
 */
export function reorderItem(profile, section, id, newIndex) {
  if (!profile || typeof profile !== "object") {
    throw new Error("Invalid profile provided to reorderItem");
  }

  const allowedSections = ["education", "experience", "projects", "skills", "languages", "achievements"];
  if (!allowedSections.includes(section)) {
    throw new Error(`Invalid section provided to reorderItem: ${section}`);
  }

  if (!id || typeof id !== "string" || id.trim() === "") {
    throw new Error("Invalid id provided to reorderItem");
  }

  if (typeof newIndex !== "number" || !Number.isInteger(newIndex)) {
    throw new Error("Invalid newIndex provided to reorderItem: must be an integer");
  }

  const currentList = Array.isArray(profile[section]) ? profile[section] : [];
  const oldIndex = currentList.findIndex(item => item.id === id);

  if (oldIndex === -1) {
    throw new Error(`Item with id "${id}" not found in section "${section}"`);
  }

  if (newIndex < 0 || newIndex >= currentList.length) {
    throw new Error(`Out of range newIndex provided to reorderItem: ${newIndex} (list length: ${currentList.length})`);
  }

  if (oldIndex === newIndex) {
    return { ...profile };
  }

  const newList = [...currentList];
  const [movedItem] = newList.splice(oldIndex, 1);
  newList.splice(newIndex, 0, movedItem);

  const updated = {
    ...profile,
    [section]: newList
  };

  assertValidProfile(updated);
  return updated;
}

/**
 * Extracts unique suggestion values for tags and locations across a user profile.
 * Pure function: inspects profile collections without mutating input.
 *
 * @param {Object} profile - CV profile object
 * @returns {{ tags: string[], locations: string[] }}
 */
export function getProfileSuggestions(profile) {
  if (!profile || typeof profile !== "object") {
    return { tags: [], locations: [] };
  }

  const tagsSet = new Set();
  const locationSet = new Set();

  const sections = ["experience", "education", "projects", "skills", "languages", "achievements"];
  for (const section of sections) {
    const items = profile[section];
    if (Array.isArray(items)) {
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        if (Array.isArray(item.tags)) {
          for (const tag of item.tags) {
            if (tag && typeof tag === "string" && tag.trim()) {
              tagsSet.add(tag.trim());
            }
          }
        }
        if (typeof item.location === "string" && item.location.trim()) {
          locationSet.add(item.location.trim());
        }
      }
    }
  }

  return {
    tags: Array.from(tagsSet).sort(),
    locations: Array.from(locationSet).sort()
  };
}

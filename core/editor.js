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

  return {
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

  return {
    ...profile,
    basics: newBasics
  };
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

  if (segments.length === 1) {
    return {
      ...profile,
      [topKey]: value
    };
  }

  if (topKey === "basics") {
    const basics = profile.basics || {};
    const basicsSubKey = segments[1];
    const allowedBasicsKeys = ["fullName", "currentRole", "phone", "email", "photo", "address", "links"];

    if (!allowedBasicsKeys.includes(basicsSubKey)) {
      throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
    }

    if (segments.length === 2) {
      return {
        ...profile,
        basics: {
          ...basics,
          [basicsSubKey]: value
        }
      };
    }

    if (basicsSubKey === "address") {
      const address = basics.address || {};
      const addrField = segments[2];
      const allowedAddressKeys = ["street", "postalCode", "city", "region", "country"];

      if (!allowedAddressKeys.includes(addrField) || segments.length > 3) {
        throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
      }

      return {
        ...profile,
        basics: {
          ...basics,
          address: {
            ...address,
            [addrField]: value
          }
        }
      };
    }

    if (basicsSubKey === "photo") {
      const photo = basics.photo || {};
      const photoField = segments[2];
      const allowedPhotoKeys = ["path", "alt"];

      if (!allowedPhotoKeys.includes(photoField) || segments.length > 3) {
        throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
      }

      return {
        ...profile,
        basics: {
          ...basics,
          photo: {
            ...photo,
            [photoField]: value
          }
        }
      };
    }
  }

  throw new Error(`Unknown or invalid profile path: ${segments.join(".")}`);
}

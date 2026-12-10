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

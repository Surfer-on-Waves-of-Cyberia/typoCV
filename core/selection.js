/**
 * Core selection engine for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 */

/**
 * Filters the sections of a CV dataset to include only items where visible is true.
 * 
 * @param {Object} cvData - The parsed CV data object matching cvSchema.
 * @returns {Object} A new CV data object with section item arrays filtered by visible === true.
 */
export function selectVisible(cvData) {
  if (!cvData || typeof cvData !== 'object') {
    return cvData;
  }

  const sectionsToFilter = ['experience', 'education', 'projects', 'skills', 'languages', 'achievements'];
  const result = { ...cvData };

  for (const section of sectionsToFilter) {
    if (Array.isArray(result[section])) {
      result[section] = result[section].filter(item => item && item.visible === true);
    }
  }

  return result;
}

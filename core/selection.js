/**
 * Core selection engine for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 */

/**
 * Filters the sections of a CV dataset to include only items matching visibility and optional OR-tags.
 * 
 * @param {Object} cvData - The parsed CV data object matching cvSchema.
 * @param {Object} [options] - Selection options.
 * @param {string[]} [options.tags=[]] - Optional array of active tags for OR-filtering.
 * @returns {Object} A new CV data object with filtered section item arrays.
 */
export function selectVisible(cvData, options = {}) {
  if (!cvData || typeof cvData !== 'object') {
    return cvData;
  }

  const sectionsToFilter = ['experience', 'education', 'projects', 'skills', 'languages', 'achievements'];
  const result = { ...cvData };
  const activeTags = Array.isArray(options.tags) ? options.tags : [];

  for (const section of sectionsToFilter) {
    if (Array.isArray(result[section])) {
      result[section] = result[section].filter(item => {
        if (!item || item.visible !== true) {
          return false;
        }
        if (activeTags.length > 0) {
          const itemTags = Array.isArray(item.tags) ? item.tags : [];
          return activeTags.some(tag => itemTags.includes(tag));
        }
        return true;
      });
    }
  }

  return result;
}

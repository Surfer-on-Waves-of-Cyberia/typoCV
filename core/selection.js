/**
 * Core selection engine for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 */

/**
 * Filters the sections of a CV dataset to include only items matching visibility,
 * optional OR-tags, and manual include/exclude overrides.
 * 
 * @param {Object} cvData - The parsed CV data object matching cvSchema.
 * @param {Object} [options] - Selection options.
 * @param {string[]} [options.tags=[]] - Optional array of active tags for OR-filtering.
 * @param {string[]} [options.include=[]] - Optional array of item IDs to explicitly include.
 * @param {string[]} [options.exclude=[]] - Optional array of item IDs to explicitly exclude.
 * @returns {Object} A new CV data object with filtered section item arrays.
 */
export function selectVisible(cvData, options = {}) {
  if (!cvData || typeof cvData !== 'object') {
    return cvData;
  }

  const sectionsToFilter = ['experience', 'education', 'projects', 'skills', 'languages', 'achievements'];
  const result = { ...cvData };
  const activeTags = Array.isArray(options.tags) ? options.tags : [];
  const manualInclude = new Set(Array.isArray(options.include) ? options.include : []);
  const manualExclude = new Set(Array.isArray(options.exclude) ? options.exclude : []);

  for (const section of sectionsToFilter) {
    if (Array.isArray(result[section])) {
      result[section] = result[section].filter(item => {
        if (!item) {
          return false;
        }

        const itemId = item.id;
        const isExplicitlyExcluded = itemId !== undefined && manualExclude.has(itemId);
        if (isExplicitlyExcluded) {
          return false;
        }

        const isExplicitlyIncluded = itemId !== undefined && manualInclude.has(itemId);
        if (isExplicitlyIncluded) {
          return true;
        }

        // Base visibility check
        if (item.visible !== true) {
          return false;
        }

        // Optional OR-tag check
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

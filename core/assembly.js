/**
 * Core CV assembly and localization selection engine for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 */

import { selectVisible } from './selection.js';
import { validateCv } from './validate_cv.js';

/**
 * Assembles and localizes a CV dataset.
 * Runs validation against schema, applies selection (visibility, tags, include/exclude),
 * and handles locale selection with fallback behavior.
 * 
 * @param {Object} cvData - The parsed CV data object matching cvSchema.
 * @param {Object} [options] - Assembly and selection options.
 * @param {string} [options.locale] - Target locale requested (falls back to cvData.locale).
 * @param {string[]} [options.tags=[]] - Optional array of active tags for OR-filtering.
 * @param {string[]} [options.include=[]] - Optional array of item IDs to explicitly include.
 * @param {string[]} [options.exclude=[]] - Optional array of item IDs to explicitly exclude.
 * @param {boolean} [options.validate=true] - Whether to validate cvData against schema before assembly.
 * @returns {Object} An assembled, filtered, and localized CV data object.
 * @throws {Error} If validation fails and options.validate is true.
 */
export function assembleCv(cvData, options = {}) {
  if (!cvData || typeof cvData !== 'object') {
    throw new TypeError('cvData must be a valid object');
  }

  const shouldValidate = options.validate !== false;
  if (shouldValidate) {
    const validationResult = validateCv(cvData);
    if (!validationResult.valid) {
      const errorMessages = validationResult.errors
        .map(e => `  - ${e.path}: ${e.message}`)
        .join('\n');
      throw new Error(`CV data validation failed during assembly:\n${errorMessages}`);
    }
  }

  // 1. Run selection engine (visibility, tags, include/exclude overrides)
  const filteredData = selectVisible(cvData, {
    tags: options.tags,
    include: options.include,
    exclude: options.exclude
  });

  // 2. Handle localization selection & fallback behavior
  const requestedLocale = options.locale || filteredData.locale;
  const baseLocale = filteredData.locale || 'en';
  const finalLocale = requestedLocale || baseLocale;

  // Clone filtered data to attach metadata / finalized locale
  const assembled = {
    ...filteredData,
    locale: finalLocale,
    meta: {
      ...(filteredData.meta || {}),
      selectedLocale: finalLocale,
      fallbackUsed: Boolean(options.locale && options.locale !== baseLocale)
    }
  };

  return assembled;
}

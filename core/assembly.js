/**
 * Core CV assembly and localization selection engine for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 */

import { selectVisible } from './selection.js';
import { validateCv } from './validate_cv.js';

const SECTION_KEYS = ['experience', 'education', 'projects', 'skills', 'languages', 'achievements'];

function cleanString(value) {
  return value == null ? '' : String(value).trim();
}

function cleanStringList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(cleanString).filter(Boolean);
}

function cleanLinks(links) {
  if (!Array.isArray(links)) return [];
  const cleaned = [];
  for (const link of links) {
    if (!link || typeof link !== 'object') continue;
    const label = cleanString(link.label);
    const url = cleanString(link.url);
    if (!label && !url) continue;
    cleaned.push({ label, url });
  }
  return cleaned;
}

/**
 * Returns a copy of an item with empty/whitespace string fields, empty
 * highlight/detail lists, and empty links omitted. Never mutates input.
 */
function cleanItem(item) {
  if (!item || typeof item !== 'object') return item;
  const cleaned = {};
  for (const [key, value] of Object.entries(item)) {
    if (key === 'highlights' || key === 'details') {
      const list = cleanStringList(value);
      if (list.length > 0) cleaned[key] = list;
    } else if (key === 'links') {
      const links = cleanLinks(value);
      if (links.length > 0) cleaned[key] = links;
    } else if (key === 'tags') {
      const tags = cleanStringList(value);
      if (tags.length > 0) cleaned[key] = tags;
    } else if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) cleaned[key] = trimmed;
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

function cleanBasics(basics) {
  if (!basics || typeof basics !== 'object') return basics;
  const cleaned = {};
  for (const [key, value] of Object.entries(basics)) {
    if (key === 'links') {
      const links = cleanLinks(value);
      if (links.length > 0) cleaned[key] = links;
    } else if (key === 'address' && value && typeof value === 'object') {
      const address = {};
      for (const [addrKey, addrValue] of Object.entries(value)) {
        const trimmed = cleanString(addrValue);
        if (trimmed) address[addrKey] = trimmed;
      }
      if (Object.keys(address).length > 0) cleaned[key] = address;
    } else if (key === 'photo' && value && typeof value === 'object') {
      const photo = {};
      for (const [photoKey, photoValue] of Object.entries(value)) {
        const trimmed = cleanString(photoValue);
        if (trimmed) photo[photoKey] = trimmed;
      }
      if (Object.keys(photo).length > 0) cleaned[key] = photo;
    } else if (typeof value === 'string') {
      const trimmed = value.trim();
      // Preserve explicitly-empty license/projectsNote so the renderer can
      // distinguish "intentionally omitted" from "absent" (legacy default).
      if (trimmed || key === 'license' || key === 'projectsNote') cleaned[key] = trimmed;
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

/**
 * Prunes empty fields/lists from filtered data without mutating the input.
 * - Skills/languages with an empty name are dropped, so a skill group/category
 *   with no visible/matched (named) skills never reaches rendering.
 * - Empty highlights/details/links/tags and empty contact fields are omitted.
 * - Top-level section arrays are kept (possibly empty) for API stability:
 *   an empty array is the assembler's signal that the renderer must omit
 *   that section entirely (no orphan header). Deleting the keys would break
 *   downstream consumers such as quality_checks.js that distinguish
 *   "completely empty" from "missing".
 */
function pruneEmptyFields(data) {
  const result = { ...data };
  if (data.basics && typeof data.basics === 'object') {
    result.basics = cleanBasics(data.basics);
  }
  for (const section of SECTION_KEYS) {
    if (!Array.isArray(result[section])) continue;
    let items = result[section].map(cleanItem);
    if (section === 'skills' || section === 'languages') {
      items = items.filter(item => item && cleanString(item.name));
    }
    result[section] = items;
  }
  return result;
}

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

  // 2. Omit empty fields/lists and nameless skills/languages so empty
  //    categories/sections have nothing to render (renderer omits headers).
  const prunedData = pruneEmptyFields(filteredData);

  // 3. Handle localization selection & fallback behavior
  const requestedLocale = options.locale || prunedData.locale;
  const baseLocale = prunedData.locale || 'en';
  const finalLocale = requestedLocale || baseLocale;

  // Clone filtered data to attach metadata / finalized locale
  const assembled = {
    ...prunedData,
    locale: finalLocale,
    meta: {
      ...(prunedData.meta || {}),
      selectedLocale: finalLocale,
      fallbackUsed: Boolean(options.locale && options.locale !== baseLocale)
    }
  };

  return assembled;
}

/**
 * Assembles a CV dataset using a named build preset defined in cvData.presets.
 * 
 * @param {Object} cvData - The parsed CV data object matching cvSchema.
 * @param {string} presetName - The name of the preset to load from cvData.presets.
 * @param {Object} [options] - Additional assembly overrides or validation flags.
 * @param {boolean} [options.validate=true] - Whether to validate cvData against schema.
 * @returns {Object} An assembled, filtered, and localized CV data object according to the preset.
 * @throws {Error} If the preset does not exist or validation fails.
 */
export function assembleWithPreset(cvData, presetName, options = {}) {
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
      throw new Error(`CV data validation failed during preset assembly:\n${errorMessages}`);
    }
  }

  const presets = cvData.presets || {};
  if (!presets[presetName]) {
    throw new Error(`Build preset '${presetName}' not found in cvData.presets`);
  }

  const preset = presets[presetName];

  // Merge preset options into assembleCv options
  return assembleCv(cvData, {
    locale: preset.locale,
    tags: preset.tags,
    include: preset.include,
    exclude: preset.exclude,
    validate: false // already validated above if requested
  });
}

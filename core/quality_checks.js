/**
 * Core CV pre-export completeness and quality checks for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 * Pure functions: non-mutating inspection of assembled CV data objects.
 */

/**
 * Checks an assembled CV object for completeness, empty key sections after filtering,
 * missing localized fields for the target locale, and basic content/quality warnings.
 * 
 * @param {Object} assembledCv - The assembled CV object (e.g. from assembleCv).
 * @returns {Object} An object containing { valid: boolean, errors: Array<string>, warnings: Array<string> }
 */
export function checkAssembledCv(assembledCv) {
  if (!assembledCv || typeof assembledCv !== 'object') {
    throw new TypeError('assembledCv must be a valid object');
  }

  const errors = [];
  const warnings = [];

  const locale = assembledCv.locale || 'en';
  const basics = assembledCv.basics || {};

  // 1. Essentials / Basics checks (errors or warnings)
  if (!basics.fullName || typeof basics.fullName !== 'string' || basics.fullName.trim() === '') {
    errors.push('Missing required basic field: fullName');
  }

  if (!basics.email && !basics.phone) {
    warnings.push('Missing contact essentials: both email and phone are empty');
  }

  if (!basics.summary && !basics.currentRole) {
    warnings.push('Missing profile summary and currentRole: profile lacks high-level overview');
  }

  // 2. Empty key sections after tag / override filtering
  const keySections = ['experience', 'education', 'skills', 'projects'];
  for (const section of keySections) {
    const items = assembledCv[section];
    if (Array.isArray(items) && items.length === 0) {
      warnings.push(`Key section '${section}' is completely empty after tag/override filtering`);
    } else if (!Array.isArray(items)) {
      warnings.push(`Section '${section}' is missing or not an array`);
    }
  }

  // 3. Missing or fallback localized fields for the target locale
  // Check if strings or summaries in items look like they might have fallback or missing target fields
  // For instance, check if experience roles or descriptions contain potential locale mismatches or placeholders,
  // or check general completeness per item.
  if (Array.isArray(assembledCv.experience)) {
    assembledCv.experience.forEach((item, index) => {
      if (!item.role || item.role.trim() === '') {
        warnings.push(`Experience item at index ${index} (${item.id || 'unknown ID'}) is missing 'role'`);
      }
      if (!item.organization || item.organization.trim() === '') {
        warnings.push(`Experience item at index ${index} (${item.id || 'unknown ID'}) is missing 'organization'`);
      }
      if (!item.date || item.date.trim() === '') {
        warnings.push(`Experience item at index ${index} (${item.id || 'unknown ID'}) is missing 'date'`);
      }
    });
  }

  if (Array.isArray(assembledCv.education)) {
    assembledCv.education.forEach((item, index) => {
      if (!item.degree || item.degree.trim() === '') {
        warnings.push(`Education item at index ${index} (${item.id || 'unknown ID'}) is missing 'degree'`);
      }
      if (!item.institution || item.institution.trim() === '') {
        warnings.push(`Education item at index ${index} (${item.id || 'unknown ID'}) is missing 'institution'`);
      }
    });
  }

  if (Array.isArray(assembledCv.projects)) {
    assembledCv.projects.forEach((item, index) => {
      if (!item.title || item.title.trim() === '') {
        warnings.push(`Project item at index ${index} (${item.id || 'unknown ID'}) is missing 'title'`);
      }
    });
  }

  // 4. Oversized item counts / layout overflow warnings
  const maxRecommendedItems = {
    experience: 10,
    education: 6,
    projects: 10,
    skills: 30,
    languages: 8,
    achievements: 8
  };

  for (const [section, maxCount] of Object.entries(maxRecommendedItems)) {
    const items = assembledCv[section];
    if (Array.isArray(items) && items.length > maxCount) {
      warnings.push(`Oversized item count in '${section}': ${items.length} items (recommended max: ${maxCount} for single-page layout fit)`);
    }
  }

  // Locale check: verify locale matches expected format ('en' or 'de' or similar)
  if (locale !== 'en' && locale !== 'de') {
    warnings.push(`Uncommon or unhandled target locale '${locale}'; ensure templates support this locale`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

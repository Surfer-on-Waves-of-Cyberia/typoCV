/**
 * Core export engine for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document inside core/.
 * Pure data transformation and export packaging: wraps preview generation,
 * validates quality checks, formats metadata, and provides export artifact descriptors.
 */

import { generatePreview } from './preview.js';

/**
 * Exports a CV (HTML string and optionally prepares PDF metadata/descriptor),
 * running pre-export quality checks and enforcing strict validation / error handling.
 * 
 * @param {Object} cvData - The raw CV data object.
 * @param {Object} [options] - Export options.
 * @param {string} [options.templateName='swiss_grid'] - Base template name.
 * @param {string} [options.locale='en'] - Target locale ('en' or 'de').
 * @param {string} [options.templateHtml] - Pre-loaded template HTML string.
 * @param {string[]} [options.tags=[]] - Active OR-tags.
 * @param {string[]} [options.include=[]] - Explicit include IDs.
 * @param {string[]} [options.exclude=[]] - Explicit exclude IDs.
 * @param {string} [options.preset] - Optional preset name.
 * @param {boolean} [options.strict=false] - If true, throws an Error when quality check errors or strict validation fail.
 * @returns {Object} { html: string, quality: Object, assembled: Object, templateUsed: string, locale: string, artifacts: Object }
 */
export function exportCv(cvData, options = {}) {
  if (!cvData || typeof cvData !== 'object') {
    throw new TypeError('cvData must be a valid object');
  }

  // Generate preview bundle (which handles assembly, template resolution, and quality checks)
  const preview = generatePreview(cvData, options);

  // Check quality errors and strict mode
  if (options.strict) {
    if (!preview.quality.valid) {
      const errMessages = preview.quality.errors.join('; ');
      throw new Error(`Export failed: CV quality/validation errors detected: ${errMessages}`);
    }
  }

  // Construct export artifacts metadata descriptor
  const baseName = options.outputBaseName || `cv_${options.templateName || 'swiss_grid'}_${preview.locale}`;
  const artifacts = {
    html: {
      filename: `${baseName}.html`,
      content: preview.html,
      size: preview.html.length
    },
    pdf: {
      filename: `${baseName}.pdf`,
      requested: Boolean(options.pdf)
    }
  };

  return {
    html: preview.html,
    quality: preview.quality,
    assembled: preview.assembled,
    templateUsed: preview.templateUsed,
    locale: preview.locale,
    artifacts
  };
}

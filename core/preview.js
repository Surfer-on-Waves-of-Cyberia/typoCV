/**
 * Core live template preview & switching helper for typoCV.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 * Pure functions: manages template rendering with template name and locale switching.
 */

import { assembleCv } from './assembly.js';
import { renderTemplate } from './render_html.js';
import { checkAssembledCv } from './quality_checks.js';

/**
 * Generates a preview bundle for a given CV dataset, template, locale, and options.
 * Assembles the CV for the requested locale, runs pre-export quality checks,
 * and renders the template.
 * 
 * @param {Object} cvData - The raw CV data object.
 * @param {Object} [options] - Preview options.
 * @param {string} [options.templateName='swiss_grid'] - Base template name (e.g. 'swiss_grid', 'clean_editorial').
 * @param {string} [options.locale='en'] - Target locale ('en' or 'de').
 * @param {string} [options.templateHtml] - Pre-loaded template HTML string matching templateName and locale.
 * @param {string[]} [options.tags=[]] - Optional active OR-tags.
 * @param {string[]} [options.include=[]] - Optional explicit include IDs.
 * @param {string[]} [options.exclude=[]] - Optional explicit exclude IDs.
 * @returns {Object} { assembled: Object, html: string, quality: Object, templateUsed: string }
 */
export function generatePreview(cvData, options = {}) {
  if (!cvData || typeof cvData !== 'object') {
    throw new TypeError('cvData must be a valid object');
  }

  const templateName = options.templateName || 'swiss_grid';
  const locale = options.locale || 'en';

  // 1. Assemble CV dataset with requested locale and selection options
  const assembled = assembleCv(cvData, {
    locale,
    tags: options.tags,
    include: options.include,
    exclude: options.exclude,
    validate: options.validate !== false
  });

  // 2. Run pre-export quality checks
  const quality = checkAssembledCv(assembled);

  // 3. Determine localized template name if templateHtml not explicitly provided
  const templateSuffix = locale === 'de' ? '_de' : '_en';
  const resolvedTemplateName = templateName.endsWith('_de') || templateName.endsWith('_en')
    ? templateName
    : `${templateName}${templateSuffix}`;

  let html = '';
  if (options.templateHtml) {
    html = renderTemplate(options.templateHtml, assembled);
  }

  return {
    assembled,
    html,
    quality,
    templateUsed: resolvedTemplateName,
    locale
  };
}

/**
 * Returns a list of available standard template names and locales supported in typoCV.
 * @returns {string[]}
 */
export function listSupportedTemplates() {
  return [
    'clean_editorial_en',
    'clean_editorial_de',
    'editorial_folio_en',
    'editorial_folio_de',
    'mono_index_en',
    'mono_index_de',
    'patch_board_en',
    'patch_board_de',
    'studio_patch_en',
    'studio_patch_de',
    'swiss_grid_en',
    'swiss_grid_de',
    'tty_term_en',
    'tty_term_de'
  ];
}

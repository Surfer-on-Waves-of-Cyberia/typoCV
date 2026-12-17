/**
 * Core HTML template rendering engine for typoCV.
 * Consumes assembled CV data from assembleCv (core/assembly.js)
 * and generic HTML template strings from templates/*.html.
 * Platform-agnostic vanilla JavaScript (ES modules).
 * No node:fs, node:path, process, window, or document.
 */

import { assembleCv } from './assembly.js';

/**
 * Escapes HTML special characters to prevent injection.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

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

function renderHighlights(highlights) {
  const list = cleanStringList(highlights);
  if (list.length === 0) return '';
  return `<ul>${list.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`;
}

function titleOrgHtml(title, org, separator) {
  const titleHtml = title ? `<span class="title">${escapeHtml(title)}</span>` : '';
  const orgHtml = org ? `<span class="org">${title ? separator : ''}${escapeHtml(org)}</span>` : '';
  return `${titleHtml}${orgHtml}`;
}

/**
 * Renders a list of links (e.g., GitHub, portfolio, source).
 * @param {Array} links
 * @returns {string}
 */
function renderLinks(links) {
  const cleaned = cleanLinks(links);
  if (cleaned.length === 0) return '';
  return cleaned.map(link => {
    if (!link.url) return escapeHtml(link.label);
    const label = escapeHtml(link.label || link.url);
    const url = escapeHtml(link.url);
    return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
  }).join(' · ');
}

/**
 * Renders education entries into HTML table structure.
 * @param {Array} education
 * @returns {string}
 */
function renderEducation(education) {
  if (!Array.isArray(education) || education.length === 0) return '';
  return education.map(item => {
    const location = cleanString(item.location);
    const highlights = renderHighlights(item.highlights);
    const details = renderHighlights(item.details);
    return `
    <table class="row-tbl">
      <tr>
        <td class="col-date">${escapeHtml(cleanString(item.date))}</td>
        <td class="col-body">
          ${titleOrgHtml(cleanString(item.degree), cleanString(item.institution), ' — ')}
          ${location ? `<div class="summary">${escapeHtml(location)}</div>` : ''}
          ${highlights}
          ${details}
        </td>
      </tr>
    </table>
  `;
  }).join('');
}

function renderEducationDivs(education) {
  if (!Array.isArray(education) || education.length === 0) return '';
  return education.map(item => {
    const location = cleanString(item.location);
    const highlights = renderHighlights(item.highlights);
    const details = renderHighlights(item.details);
    return `
    <div class="entry">
      <div class="period">${escapeHtml(cleanString(item.date))}</div>
      <div class="content">
        ${titleOrgHtml(cleanString(item.degree), cleanString(item.institution), ' — ')}
        ${location ? `<div class="summary">${escapeHtml(location)}</div>` : ''}
        ${highlights}
        ${details}
      </div>
    </div>
  `;
  }).join('');
}

/**
 * Renders experience entries into HTML table structure.
 * @param {Array} experience
 * @returns {string}
 */
function renderExperience(experience) {
  if (!Array.isArray(experience) || experience.length === 0) return '';
  return experience.map(item => {
    const highlights = renderHighlights(item.highlights);
    const summary = cleanString(item.summary);
    return `
      <table class="row-tbl">
        <tr>
          <td class="col-date">${escapeHtml(cleanString(item.date))}</td>
          <td class="col-body">
            ${titleOrgHtml(cleanString(item.role), cleanString(item.organization), ' — ')}
            ${summary ? `<div class="summary">${escapeHtml(summary)}</div>` : ''}
            ${highlights}
          </td>
        </tr>
      </table>
    `;
  }).join('');
}

/**
 * Renders experience entries as flex/div items.
 * @param {Array} experience
 * @returns {string}
 */
function renderExperienceDivs(experience) {
  if (!Array.isArray(experience) || experience.length === 0) return '';
  return experience.map(item => {
    const highlights = renderHighlights(item.highlights);
    const summary = cleanString(item.summary);
    return `
      <div class="entry">
        <div class="period">${escapeHtml(cleanString(item.date))}</div>
        <div class="content">
          ${titleOrgHtml(cleanString(item.role), cleanString(item.organization), ' — ')}
          ${summary ? `<div class="summary">${escapeHtml(summary)}</div>` : ''}
          ${highlights}
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Renders projects entries into HTML table structure.
 * @param {Array} projects
 * @returns {string}
 */
function renderProjects(projects) {
  if (!Array.isArray(projects) || projects.length === 0) return '';
  return projects.map(item => {
    const linksHtml = renderLinks(item.links);
    const highlights = renderHighlights(item.highlights);
    const description = cleanString(item.description);
    return `
      <table class="row-tbl">
        <tr>
          <td class="col-date">${escapeHtml(cleanString(item.date))}</td>
          <td class="col-body">
            ${titleOrgHtml(cleanString(item.title), '', '')}${linksHtml ? ` <span class="org">(${linksHtml})</span>` : ''}
            ${description ? `<div class="summary">${escapeHtml(description)}</div>` : ''}
            ${highlights}
          </td>
        </tr>
      </table>
    `;
  }).join('');
}

/**
 * Renders projects entries as flex/div items.
 * @param {Array} projects
 * @returns {string}
 */
function renderProjectsDivs(projects) {
  if (!Array.isArray(projects) || projects.length === 0) return '';
  return projects.map(item => {
    const linksHtml = renderLinks(item.links);
    const highlights = renderHighlights(item.highlights);
    const description = cleanString(item.description);
    return `
      <div class="entry">
        <div class="period">${escapeHtml(cleanString(item.date))}</div>
        <div class="content">
          ${titleOrgHtml(cleanString(item.title), '', '')}${linksHtml ? ` <span class="org">(${linksHtml})</span>` : ''}
          ${description ? `<div class="summary">${escapeHtml(description)}</div>` : ''}
          ${highlights}
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Groups and formats skills by category/group.
 * @param {Array} skills
 * @returns {Object} Dictionary of skill groups formatted as comma-separated strings.
 */
function groupSkills(skills) {
  const groups = {};
  if (Array.isArray(skills)) {
    for (const skill of skills) {
      const name = cleanString(skill && skill.name);
      if (!name) continue;
      const groupName = cleanString(skill.group) || 'General';
      if (!groups[groupName]) groups[groupName] = [];
      groups[groupName].push(escapeHtml(name));
    }
  }
  const result = {};
  for (const [groupName, skillNames] of Object.entries(groups)) {
    const cleaned = skillNames.filter(Boolean);
    if (cleaned.length > 0) result[groupName] = cleaned.join(', ');
  }
  return result;
}

/**
 * Formats languages skill array.
 * @param {Array} languages
 * @returns {string}
 */
function renderLanguages(languages) {
  if (!Array.isArray(languages) || languages.length === 0) return '';
  return languages
    .map(l => ({ name: cleanString(l && l.name), level: cleanString(l && l.level) }))
    .filter(l => l.name)
    .map(l => l.level ? `${escapeHtml(l.name)} (${escapeHtml(l.level)})` : escapeHtml(l.name))
    .join(', ');
}

/**
 * Formats a schema `basics.address` object ({ street, postalCode, city, region, country })
 * as a single clean contact line, skipping missing/empty parts.
 * @param {Object} address
 * @returns {string} Raw (unescaped) address line, e.g. "Main Street 1 · 12345 Berlin · Germany"
 */
function formatAddress(address) {
  if (!address || typeof address !== 'object') return '';
  const clean = (value) => (value == null ? '' : String(value).trim());
  const postalCity = [clean(address.postalCode), clean(address.city)].filter(Boolean).join(' ');
  return [clean(address.street), postalCity, clean(address.region), clean(address.country)]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Extracts basic info helpers and block HTML for templates.
 * @param {Object} assembledCvData
 * @returns {Object}
 */
export function buildTemplateContext(assembledCvData) {
  const basics = assembledCvData.basics || {};
  const name = escapeHtml(cleanString(basics.fullName));
  const targetRole = escapeHtml(cleanString(basics.currentRole));
  // Schema address lives at basics.address {street, postalCode, city, region, country};
  // there is no basics.location. Fall back to it only for unvalidated legacy data.
  const addressLine = escapeHtml(formatAddress(basics.address));
  const legacyLocation = cleanString(basics.location) ? escapeHtml(cleanString(basics.location)) : '';
  const location = addressLine || legacyLocation;
  const address = addressLine || legacyLocation;
  const phone = escapeHtml(cleanString(basics.phone));
  const email = escapeHtml(cleanString(basics.email));

  const links = cleanLinks(basics.links);
  const githubLink = links.find(l => l.url && l.label.toLowerCase().includes('github')) || links.find(l => l.url);
  const githubHtml = githubLink && githubLink.url ? `<a href="${escapeHtml(githubLink.url)}" target="_blank" rel="noopener">${escapeHtml(githubLink.label || githubLink.url)}</a>` : '';
  const githubPlain = githubLink ? escapeHtml(githubLink.label || githubLink.url) : '';

  const videoLink = links.find(l => l.url && l.label.toLowerCase().includes('video'));
  const videoHtml = videoLink ? `<a href="${escapeHtml(videoLink.url)}" target="_blank" rel="noopener">${escapeHtml(videoLink.label || videoLink.url)}</a>` : '';

  // Absent license/projectsNote keep legacy defaults; explicitly empty
  // values are preserved as empty so templates can omit them cleanly.
  const license = basics.license === undefined ? 'CC BY 4.0' : escapeHtml(cleanString(basics.license));
  const projectsNote = basics.projectsNote === undefined ? escapeHtml('Source code and interactive demos available on GitHub.') : escapeHtml(cleanString(basics.projectsNote));

  const skillsMap = groupSkills(assembledCvData.skills);
  const languagesStr = renderLanguages(assembledCvData.languages);

  // No arbitrary first-group fallback: a category with no matched skills
  // stays empty so its label/row can be omitted. Ungrouped skills ('General')
  // remain visible under Media as a last resort.
  const mediaSkills = skillsMap['Media'] || skillsMap['Media, Audio & HCI'] || skillsMap['Design'] || skillsMap['General'] || '';
  const techSkills = skillsMap['Systems'] || skillsMap['Web, Programmierung & Systeme'] || skillsMap['Languages'] || skillsMap['Development'] || '';
  const docsSkills = skillsMap['Docs'] || skillsMap['Dokumentation & Struktur'] || '';
  const langSkills = languagesStr || skillsMap['Languages'] || '';
  const hasSkills = (mediaSkills || techSkills || docsSkills || langSkills) ? '1' : '';

  // Determine whether template should use divs or tables based on content structure or defaults
  const educationHtml = renderEducation(assembledCvData.education);
  const educationDivsHtml = renderEducationDivs(assembledCvData.education);
  const experienceHtml = renderExperience(assembledCvData.experience);
  const experienceDivsHtml = renderExperienceDivs(assembledCvData.experience);
  const projectsHtml = renderProjects(assembledCvData.projects);
  const projectsDivsHtml = renderProjectsDivs(assembledCvData.projects);

  return {
    NAME: name,
    TARGET_ROLE: targetRole,
    LOCATION: location,
    ADDRESS: address,
    PHONE: phone,
    EMAIL: email,
    GITHUB: githubHtml,
    GITHUB_PLAIN: githubPlain,
    VIDEO: videoHtml,
    LICENSE: license,
    PROJECTS_NOTE: projectsNote,
    SKILLS_MEDIA: mediaSkills,
    SKILLS_TECH: techSkills,
    SKILLS_DOCS: docsSkills,
    SKILLS_LANG: langSkills,
    HAS_SKILLS: hasSkills,
    SKILLS_ANY: hasSkills,
    LOCALE: escapeHtml(assembledCvData.locale || 'en'),
    EDUCATION_HTML: educationHtml,
    EDUCATION_DIVS_HTML: educationDivsHtml,
    EXPERIENCE_HTML: experienceHtml,
    EXPERIENCE_DIVS_HTML: experienceDivsHtml,
    PROJECTS_HTML: projectsHtml,
    PROJECTS_DIVS_HTML: projectsDivsHtml
  };
}

/**
 * Generic template engine function.
 * Renders a template HTML string by replacing {{PLACEHOLDER}} tokens with assembled CV data context.
 * 
 * @param {string} templateHtml - Raw HTML template string containing {{KEY}} placeholders.
 * @param {Object} assembledCvData - Assembled CV data object.
 * @returns {string} Fully rendered HTML string.
 */

function stripTags(html) {
  return String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ');
}

function textContent(html) {
  return stripTags(html).replace(/\s+/g, ' ').trim();
}

function isEmptyText(html) {
  return /^[\s\u00b7|,:>]*$/.test(textContent(html));
}

function cleanSeparators(html) {
  let r = html;
  r = r.replace(/\u00b7(?:\s*\u00b7)+/g, '\u00b7');
  r = r.replace(/\|(?:\s*\|)+/g, '|');
  // Leading separator inside a block opening tag, or right after <br>
  r = r.replace(/(<(?:div|p|td|span|h1|h2|h3)[^>]*>)\s*(?:[oO]\s*)?[\u00b7|]\s*/gi, '$1');
  r = r.replace(/(<br\s*\/?>)\s*(?:[oO]\s*)?[\u00b7|]\s*/gi, '$1');
  // Standalone orphaned single letter 'o' or 'O' right at start of block or before separator
  r = r.replace(/(<(?:div|p|td|span)[^>]*>)\s*[oO]\s*([\u00b7|])/gi, '$1$2');
  r = r.replace(/(<(?:div|p|td|span)[^>]*>)\s*[oO]\s*(?=[^<])/gi, '$1');
  // Trailing separator before a closing tag or <br>
  r = r.replace(/\s*[\u00b7|]\s*(?=<\/)/g, '');
  r = r.replace(/\s*[\u00b7|]\s*(?=<br\b)/gi, '');
  // Empty <br> lines / leading or trailing <br> in a block
  r = r.replace(/<br\s*\/?>\s*<br\s*\/?>/gi, '<br>');
  r = r.replace(/(<(?:div|p|td|span|h1|h2|h3)[^>]*>)\s*<br\s*\/?>\s*/gi, '$1');
  r = r.replace(/\s*<br\s*\/?>\s*(?=<\/)/gi, '');
  // Stray leading/trailing commas (leftover org separators)
  r = r.replace(/(<(?:div|p|td|span)[^>]*>)\s*,\s*/gi, '$1');
  r = r.replace(/\s*,\s*(?=<\/)/g, '');
  return r;
}


function removeOrphanHeaders(html) {
  let result = html;
  const headerRe = /<h2\b[^>]*>[^<]*<\/h2>|<div class="sec-title"[^>]*>[^<]*<\/div>/gi;
  let changed = true;
  let iterations = 0;
  while (changed && iterations++ < 10) {
    changed = false;
    headerRe.lastIndex = 0;
    let match;
    while ((match = headerRe.exec(result)) !== null) {
      const headerEnd = match.index + match[0].length;
      const rest = result.slice(headerEnd);
      const nextHeader = rest.search(/<h2\b|<div class="sec-title"/i);
      const bodyClose = rest.search(/<\/body>/i);
      let boundary = rest.length;
      if (nextHeader !== -1) boundary = Math.min(boundary, nextHeader);
      if (bodyClose !== -1) boundary = Math.min(boundary, bodyClose);
      const segment = rest.slice(0, boundary);
      const segmentWithoutNotes = segment.replace(/<div class="(?:note|footnote)">[^<]*<\/div>/gi, '');
      if (isEmptyText(segmentWithoutNotes)) {
        result = result.slice(0, match.index) + result.slice(headerEnd);
        changed = true;
        break;
      }
    }
  }
  return result;
}

function removeEmptyContainers(html) {
  let r = html;
  r = r.replace(/<div[^>]*>\s*<\/div>/gi, '');
  r = r.replace(/<p>\s*<\/p>/gi, '');
  r = r.replace(/<h1>\s*<\/h1>/gi, '');
  r = r.replace(/<table[^>]*class="skill-tbl"[^>]*>\s*<\/table>/gi, '');
  r = r.replace(/<div[^>]*>(?:\s*[>\u00b7|:,]\s*)+<\/div>/gi, '');
  r = r.replace(/<span[^>]*>(?:\s*[\u00b7|,]\s*)+<\/span>/gi, '');
  return r;
}

function cleanupRenderedHtml(html, ctx) {
  let result = html;
  result = result.replace(/<li>\s*<\/li>/gi, '');
  result = result.replace(/<ul>\s*<\/ul>/gi, '');
  result = result.replace(/<span[^>]*class="org"[^>]*>\s*[,—–-]\s*<\/span>/gi, '');
  result = result.replace(/<span[^>]*>\s*<\/span>/gi, '');
  result = result.replace(/<tr>\s*<td class="skill-key">[^<]*<\/td>\s*<td>\s*<\/td>\s*<\/tr>/gi, '');
  result = result.replace(/<p>\s*<strong>[^<]*<\/strong>\s*:?\s*<\/p>/gi, '');
  result = result.replace(/<p>\s*<span class="badge">[^<]*<\/span>\s*:?\s*<\/p>/gi, '');
  result = result.replace(/<div class="skill-line">\s*<span class="skill-label">[^<]*<\/span>\s*:?\s*<\/div>/gi, '');
  result = result.replace(/<span>\s*(?:GitHub|Video|GH|VID):\s*<\/span>/gi, '');
  result = result.replace(/\b(?:GitHub|Video|GH|VID):\s*(?=[\u00b7|<]|$)/gi, '');
  if (!cleanString(ctx.PROJECTS_HTML)) {
    result = result.replace(/<div class="(?:note|footnote)">[^<]*<\/div>/gi, '');
  }
  result = cleanSeparators(result);
  result = removeEmptyContainers(result);
  result = removeOrphanHeaders(result);
  result = cleanSeparators(result);
  result = removeEmptyContainers(result);
  result = removeOrphanHeaders(result);
  result = cleanSeparators(result);
  return result;
}

function resolveConditionals(template, ctx) {
  let result = template;
  const innermost = /\{\{#if\s+([A-Za-z0-9_]+)\s*\}\}((?:(?!\{\{#if)[\s\S])*?)\{\{\/if\}\}/g;
  let guard = 0;
  while (innermost.test(result) && guard++ < 100) {
    innermost.lastIndex = 0;
    result = result.replace(innermost, (m, key, content) => {
      const val = ctx[key];
      const truthy = val != null && String(val).trim() !== '';
      const parts = content.split(/\{\{else\}\}/i);
      return truthy ? parts[0] : (parts[1] || '');
    });
  }
  return result;
}

export function renderTemplate(templateHtml, assembledCvData) {
  if (typeof templateHtml !== 'string') {
    throw new TypeError('templateHtml must be a string');
  }
  const ctx = buildTemplateContext(assembledCvData);

  // 1. Resolve {{#if KEY}}...{{/if}} blocks (innermost first, supports nesting)
  let result = resolveConditionals(templateHtml, ctx);

  // 2. Substitute {{KEY}} placeholders
  for (const [key, val] of Object.entries(ctx)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
    result = result.replace(regex, val != null ? val : '');
  }

  // 3. Clean up legacy templates without conditionals: empty skill rows,
  //    stray separators, empty containers, and orphan section headers.
  result = cleanupRenderedHtml(result, ctx);
  return result;
}

/**
 * High-level template renderer function.
 * @param {Object} cvData - Raw CV data object or pre-assembled CV object.
 * @param {Object} [options] - Options for assembly and template selection.
 * @param {string} [options.templateHtml] - Pre-loaded template HTML string.
 * @param {string} [options.locale] - Optional locale override.
 * @param {string[]} [options.tags=[]] - Optional tags for filtering.
 * @param {boolean} [options.preassembled=false] - If true, treats cvData as already assembled.
 * @returns {string} Rendered HTML string.
 */
export function renderCv(cvData, options = {}) {
  const assembled = options.preassembled ? cvData : assembleCv(cvData, options);
  if (!options.templateHtml) {
    throw new Error('renderCv requires options.templateHtml in the generic template engine architecture');
  }
  return renderTemplate(options.templateHtml, assembled);
}

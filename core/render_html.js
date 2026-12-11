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

/**
 * Renders a list of links (e.g., GitHub, portfolio, source).
 * @param {Array} links
 * @returns {string}
 */
function renderLinks(links) {
  if (!Array.isArray(links) || links.length === 0) return '';
  return links.map(link => {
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
  return education.map(item => `
    <table class="row-tbl">
      <tr>
        <td class="col-date">${escapeHtml(item.date || '')}</td>
        <td class="col-body">
          <span class="title">${escapeHtml(item.degree || '')}</span>
          <span class="org">, ${escapeHtml(item.institution || '')}</span>
          ${item.location ? `<div class="summary">${escapeHtml(item.location)}</div>` : ''}
        </td>
      </tr>
    </table>
  `).join('');
}

/**
 * Renders education entries as flex/div items for templates like editorial_folio, mono_index, studio_patch, tty_term.
 * @param {Array} education
 * @returns {string}
 */
function renderEducationDivs(education) {
  if (!Array.isArray(education) || education.length === 0) return '';
  return education.map(item => `
    <div class="entry">
      <div class="period">${escapeHtml(item.date || '')}</div>
      <div class="content">
        <span class="title">${escapeHtml(item.degree || '')}</span>
        <span class="org">, ${escapeHtml(item.institution || '')}</span>
        ${item.location ? `<div class="summary">${escapeHtml(item.location)}</div>` : ''}
      </div>
    </div>
  `).join('');
}

/**
 * Renders experience entries into HTML table structure.
 * @param {Array} experience
 * @returns {string}
 */
function renderExperience(experience) {
  if (!Array.isArray(experience) || experience.length === 0) return '';
  return experience.map(item => {
    const highlights = Array.isArray(item.highlights) && item.highlights.length > 0
      ? `<ul>${item.highlights.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
      : '';
    return `
      <table class="row-tbl">
        <tr>
          <td class="col-date">${escapeHtml(item.date || '')}</td>
          <td class="col-body">
            <span class="title">${escapeHtml(item.role || '')}</span>
            <span class="org"> — ${escapeHtml(item.organization || '')}</span>
            ${item.summary ? `<div class="summary">${escapeHtml(item.summary)}</div>` : ''}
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
    const highlights = Array.isArray(item.highlights) && item.highlights.length > 0
      ? `<ul>${item.highlights.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
      : '';
    return `
      <div class="entry">
        <div class="period">${escapeHtml(item.date || '')}</div>
        <div class="content">
          <span class="title">${escapeHtml(item.role || '')}</span>
          <span class="org"> — ${escapeHtml(item.organization || '')}</span>
          ${item.summary ? `<div class="summary">${escapeHtml(item.summary)}</div>` : ''}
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
    const highlights = Array.isArray(item.highlights) && item.highlights.length > 0
      ? `<ul>${item.highlights.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
      : '';
    return `
      <table class="row-tbl">
        <tr>
          <td class="col-date">${escapeHtml(item.date || '')}</td>
          <td class="col-body">
            <span class="title">${escapeHtml(item.title || '')}</span>
            ${linksHtml ? ` <span class="org">(${linksHtml})</span>` : ''}
            ${item.description ? `<div class="summary">${escapeHtml(item.description)}</div>` : ''}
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
    const highlights = Array.isArray(item.highlights) && item.highlights.length > 0
      ? `<ul>${item.highlights.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
      : '';
    return `
      <div class="entry">
        <div class="period">${escapeHtml(item.date || '')}</div>
        <div class="content">
          <span class="title">${escapeHtml(item.title || '')}</span>
          ${linksHtml ? ` <span class="org">(${linksHtml})</span>` : ''}
          ${item.description ? `<div class="summary">${escapeHtml(item.description)}</div>` : ''}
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
      const groupName = skill.group || 'General';
      if (!groups[groupName]) {
        groups[groupName] = [];
      }
      groups[groupName].push(escapeHtml(skill.name));
    }
  }
  const result = {};
  for (const [groupName, skillNames] of Object.entries(groups)) {
    result[groupName] = skillNames.join(', ');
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
  return languages.map(l => `${escapeHtml(l.name)} (${escapeHtml(l.level || '')})`).join(', ');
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
  const name = escapeHtml(basics.fullName || '');
  const targetRole = escapeHtml(basics.currentRole || '');
  // Schema address lives at basics.address {street, postalCode, city, region, country};
  // there is no basics.location. Fall back to it only for unvalidated legacy data.
  const addressLine = escapeHtml(formatAddress(basics.address));
  const legacyLocation = basics.location ? escapeHtml(basics.location) : '';
  const location = addressLine || legacyLocation;
  const address = addressLine || legacyLocation;
  const phone = escapeHtml(basics.phone || '');
  const email = escapeHtml(basics.email || '');

  const links = basics.links || [];
  const githubLink = links.find(l => l.label && l.label.toLowerCase().includes('github')) || links[0];
  const githubHtml = githubLink ? `<a href="${escapeHtml(githubLink.url)}" target="_blank" rel="noopener">${escapeHtml(githubLink.label)}</a>` : '';
  const githubPlain = githubLink ? escapeHtml(githubLink.label || githubLink.url) : '';

  const videoLink = links.find(l => l.label && l.label.toLowerCase().includes('video'));
  const videoHtml = videoLink ? `<a href="${escapeHtml(videoLink.url)}" target="_blank" rel="noopener">${escapeHtml(videoLink.label)}</a>` : '';

  const license = escapeHtml(basics.license || 'CC BY 4.0');
  const projectsNote = escapeHtml(basics.projectsNote || 'Source code and interactive demos available on GitHub.');

  const skillsMap = groupSkills(assembledCvData.skills);
  const languagesStr = renderLanguages(assembledCvData.languages);

  const mediaSkills = skillsMap['Media'] || skillsMap['Media, Audio & HCI'] || skillsMap['Design'] || Object.values(skillsMap)[0] || '';
  const techSkills = skillsMap['Systems'] || skillsMap['Web, Programmierung & Systeme'] || skillsMap['Languages'] || skillsMap['Development'] || '';
  const docsSkills = skillsMap['Docs'] || skillsMap['Dokumentation & Struktur'] || '';
  const langSkills = languagesStr || skillsMap['Languages'] || '';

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
export function renderTemplate(templateHtml, assembledCvData) {
  if (typeof templateHtml !== 'string') {
    throw new TypeError('templateHtml must be a string');
  }
  const ctx = buildTemplateContext(assembledCvData);

  let result = templateHtml;
  for (const [key, val] of Object.entries(ctx)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
    result = result.replace(regex, val != null ? val : '');
  }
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

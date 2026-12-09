/**
 * Core HTML template rendering engine for typoCV.
 * Consumes assembled CV data from assembleCv (core/assembly.js)
 * and renders target HTML templates (Swiss Grid and Clean Editorial).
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
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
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
 * Renders education entries into HTML structure matching Swiss Grid / Clean Editorial.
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
 * Renders experience entries into HTML structure.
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
 * Renders projects entries into HTML structure.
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
 * Renders Swiss Grid HTML template using assembled CV data.
 * @param {Object} assembledCvData - Assembled CV object from assembleCv.
 * @returns {string} Complete HTML string.
 */
export function renderSwissGrid(assembledCvData) {
  const basics = assembledCvData.basics || {};
  const name = escapeHtml(basics.fullName || '');
  const targetRole = escapeHtml(basics.currentRole || '');
  const location = escapeHtml(basics.location || '');
  const phone = escapeHtml(basics.phone || '');
  const email = escapeHtml(basics.email || '');
  
  const links = basics.links || [];
  const githubLink = links.find(l => l.label && l.label.toLowerCase().includes('github')) || links[0];
  const githubHtml = githubLink ? `<a href="${escapeHtml(githubLink.url)}" target="_blank" rel="noopener">${escapeHtml(githubLink.label)}</a>` : '';
  
  const educationHtml = renderEducation(assembledCvData.education);
  const experienceHtml = renderExperience(assembledCvData.experience);
  const projectsHtml = renderProjects(assembledCvData.projects);
  
  const skillsMap = groupSkills(assembledCvData.skills);
  const languagesStr = renderLanguages(assembledCvData.languages);
  
  const mediaSkills = skillsMap['Media'] || skillsMap['Media, Audio & HCI'] || skillsMap['Design'] || Object.values(skillsMap)[0] || '';
  const techSkills = skillsMap['Systems'] || skillsMap['Web, Programmierung & Systeme'] || skillsMap['Languages'] || skillsMap['Development'] || '';
  const docsSkills = skillsMap['Docs'] || skillsMap['Dokumentation & Struktur'] || '';
  const langSkills = languagesStr || skillsMap['Languages'] || '';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(assembledCvData.locale || 'en')}">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4; margin: 11.5mm 14mm; }
  body {
    font-family: "Liberation Sans", "DejaVu Sans", Arial, sans-serif;
    color: #111111;
    font-size: 8.6pt;
    line-height: 1.35;
    margin: 0;
    overflow-wrap: break-word;
  }
  header {
    border-top: 3px solid #111111;
    padding-top: 7px;
    margin-bottom: 9px;
  }
  h1 {
    font-size: 17.5pt;
    font-weight: 700;
    margin: 0 0 2px 0;
    letter-spacing: -0.35px;
  }
  .role {
    font-size: 8.6pt;
    font-weight: 700;
    color: #b91c1c;
    margin-bottom: 4px;
  }
  .contact {
    font-size: 7.6pt;
    color: #444444;
    line-height: 1.36;
    word-break: break-word;
  }
  .contact a {
    color: inherit;
    text-decoration: underline;
  }
  h2 {
    font-size: 8.2pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: #111111;
    border-top: 1px solid #111111;
    padding-top: 3.5px;
    margin: 8.5px 0 5px 0;
    page-break-after: avoid;
  }
  .row-tbl {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    margin-bottom: 5px;
    page-break-inside: avoid;
  }
  .col-date {
    width: 102px;
    vertical-align: top;
    padding-right: 11px;
    font-size: 7.6pt;
    font-weight: 700;
    color: #555555;
    line-height: 1.32;
  }
  .col-body {
    vertical-align: top;
    min-width: 0;
  }
  .title { font-weight: 700; color: #111111; }
  .org { color: #555555; font-weight: 400; }
  .summary { margin: 1.5px 0 0 0; font-size: 8pt; color: #333333; line-height: 1.32; }
  ul { margin: 2px 0 0 0; padding-left: 13.5px; }
  li { margin-bottom: 1.2px; }
  .note { font-size: 7.5pt; color: #666666; font-style: italic; margin-top: 2.5px; }

  .skill-tbl {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
  }
  .skill-tbl td {
    padding: 1.8px 4px;
    vertical-align: top;
    font-size: 8.1pt;
    line-height: 1.32;
  }
  .skill-key {
    width: 172px;
    font-weight: 700;
    color: #111111;
  }
</style>
</head>
<body>
  <header>
    <h1>${name}</h1>
    <div class="role">${targetRole}</div>
    <div class="contact">
      ${[location, phone, email].filter(Boolean).join(' · ')}<br>
      ${githubHtml ? `GitHub: ${githubHtml}` : ''}
    </div>
  </header>

  <h2>Education</h2>
  ${educationHtml}

  <h2>Experience</h2>
  ${experienceHtml}

  <h2>Selected Projects</h2>
  ${projectsHtml}

  <h2>Skills & Languages</h2>
  <table class="skill-tbl">
    ${mediaSkills ? `<tr><td class="skill-key">Media & HCI</td><td>${mediaSkills}</td></tr>` : ''}
    ${techSkills ? `<tr><td class="skill-key">Systems & Code</td><td>${techSkills}</td></tr>` : ''}
    ${docsSkills ? `<tr><td class="skill-key">Docs & Workflows</td><td>${docsSkills}</td></tr>` : ''}
    ${langSkills ? `<tr><td class="skill-key">Languages</td><td>${langSkills}</td></tr>` : ''}
  </table>
</body>
</html>`;
}

/**
 * Renders Clean Editorial HTML template using assembled CV data.
 * @param {Object} assembledCvData - Assembled CV object from assembleCv.
 * @returns {string} Complete HTML string.
 */
export function renderCleanEditorial(assembledCvData) {
  const basics = assembledCvData.basics || {};
  const name = escapeHtml(basics.fullName || '');
  const targetRole = escapeHtml(basics.currentRole || '');
  const location = escapeHtml(basics.location || '');
  const phone = escapeHtml(basics.phone || '');
  const email = escapeHtml(basics.email || '');
  
  const links = basics.links || [];
  const githubLink = links.find(l => l.label && l.label.toLowerCase().includes('github')) || links[0];
  const githubHtml = githubLink ? `<a href="${escapeHtml(githubLink.url)}" target="_blank" rel="noopener">${escapeHtml(githubLink.label)}</a>` : '';
  
  const educationHtml = renderEducation(assembledCvData.education);
  const experienceHtml = renderExperience(assembledCvData.experience);
  const projectsHtml = renderProjects(assembledCvData.projects);
  
  const skillsMap = groupSkills(assembledCvData.skills);
  const languagesStr = renderLanguages(assembledCvData.languages);
  
  const mediaSkills = skillsMap['Media'] || skillsMap['Media, Audio & HCI'] || Object.values(skillsMap)[0] || '';
  const techSkills = skillsMap['Systems'] || skillsMap['Web, Programmierung & Systeme'] || skillsMap['Languages'] || '';
  const docsSkills = skillsMap['Docs'] || skillsMap['Dokumentation & Struktur'] || '';
  const langSkills = languagesStr || '';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(assembledCvData.locale || 'de')}">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4; margin: 14mm 16mm; }
  body { font-family: "DejaVu Sans", Arial, sans-serif; color: #1b1f23; font-size: 9.5pt; line-height: 1.4; margin: 0; }
  header { border-bottom: 2px solid #1b1f23; padding-bottom: 8px; margin-bottom: 12px; }
  h1 { font-size: 18pt; margin: 0 0 4px 0; letter-spacing: -0.2px; }
  .target { font-size: 10pt; font-weight: 600; color: #2b4c7e; margin-bottom: 4px; }
  .contact { font-size: 8.5pt; color: #444; }
  .contact a { color: inherit; text-decoration: underline; }
  h2 { font-size: 10.5pt; text-transform: uppercase; letter-spacing: 0.6px; border-bottom: 1px solid #d0d7de; padding-bottom: 2px; margin: 12px 0 7px 0; color: #1b1f23; break-after: avoid; }
  .row-tbl {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    margin-bottom: 7px;
    break-inside: avoid;
  }
  .col-date { width: 115px; vertical-align: top; padding-right: 10px; font-size: 8.5pt; color: #57606a; font-weight: 600; }
  .col-body { vertical-align: top; min-width: 0; }
  .title { font-weight: 700; }
  .org { font-weight: 400; color: #444; }
  ul { margin: 2px 0 0 0; padding-left: 16px; }
  li { margin-bottom: 2px; }
  .summary { margin: 2px 0 0 0; }
  .skills p { margin: 3px 0; }
</style>
</head>
<body>
  <header>
    <h1>${name}</h1>
    <div class="target">${targetRole}</div>
    <div class="contact">
      ${[location, phone, email].filter(Boolean).join(' · ')}<br>
      ${githubHtml ? `GitHub: ${githubHtml}` : ''}
    </div>
  </header>

  <h2>Ausbildung</h2>
  ${educationHtml}

  <h2>Praxiserfahrung</h2>
  ${experienceHtml}

  <h2>Ausgewählte Projekte</h2>
  ${projectsHtml}

  <h2>Kenntnisse & Fähigkeiten</h2>
  <div class="skills">
    ${mediaSkills ? `<p><strong>Medien & Interaktion:</strong> ${mediaSkills}</p>` : ''}
    ${techSkills ? `<p><strong>Web, Programmierung & Systeme:</strong> ${techSkills}</p>` : ''}
    ${docsSkills ? `<p><strong>Dokumentation & Struktur:</strong> ${docsSkills}</p>` : ''}
    ${langSkills ? `<p><strong>Sprachen:</strong> ${langSkills}</p>` : ''}
  </div>
</body>
</html>`;
}

/**
 * High-level template renderer function.
 * @param {Object} cvData - Raw CV data object or pre-assembled CV object.
 * @param {Object} [options] - Options for assembly and template selection.
 * @param {string} [options.template='swissGrid'] - Template name ('swissGrid' or 'cleanEditorial').
 * @param {string} [options.locale] - Optional locale override.
 * @param {string[]} [options.tags=[]] - Optional tags for filtering.
 * @param {boolean} [options.preassembled=false] - If true, treats cvData as already assembled.
 * @returns {string} Rendered HTML string.
 */
export function renderCv(cvData, options = {}) {
  const templateName = options.template || 'swissGrid';
  const assembled = options.preassembled ? cvData : assembleCv(cvData, options);
  
  if (templateName === 'cleanEditorial') {
    return renderCleanEditorial(assembled);
  } else {
    return renderSwissGrid(assembled);
  }
}

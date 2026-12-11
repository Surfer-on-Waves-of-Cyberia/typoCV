import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderCv, renderTemplate, buildTemplateContext } from './render_html.js';
import cvExample from '../docs/cv_example.json' with { type: 'json' };

const sampleTemplate = `<!DOCTYPE html>
<html lang="{{LOCALE}}">
<head><meta charset="utf-8"><title>{{NAME}}</title></head>
<body>
  <h1>{{NAME}}</h1>
  <div class="role">{{TARGET_ROLE}}</div>
  <div class="contact">{{LOCATION}} · {{PHONE}} · {{EMAIL}} · {{GITHUB}} · {{VIDEO}} · {{LICENSE}}</div>
  <h2>Education</h2>
  {{EDUCATION_HTML}}
  <h2>Experience</h2>
  {{EXPERIENCE_HTML}}
  <h2>Projects</h2>
  {{PROJECTS_HTML}}
  <div class="note">{{PROJECTS_NOTE}}</div>
  <h2>Skills</h2>
  {{SKILLS_MEDIA}} | {{SKILLS_TECH}} | {{SKILLS_DOCS}} | {{SKILLS_LANG}}
</body>
</html>`;

test('renderTemplate produces valid HTML containing basics and sections', () => {
  const html = renderTemplate(sampleTemplate, cvExample);
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('Alex Example'));
  assert.ok(html.includes('Junior Software Developer'));
  assert.ok(html.includes('Education'));
  assert.ok(html.includes('Experience'));
  assert.ok(html.includes('Projects'));
  assert.ok(html.includes('JavaScript'));
});

test('renderCv high-level function runs assembly and renders template string correctly', () => {
  const html = renderCv(cvExample, { templateHtml: sampleTemplate, tags: ['js'] });
  assert.ok(html.includes('Alex Example'));
  assert.ok(html.includes('Sample CLI Tool'));
});

test('renderCv throws error if templateHtml is missing', () => {
  assert.throws(() => {
    renderCv(cvExample, {});
  }, /renderCv requires options.templateHtml/);
});

test('renderTemplate omits empty sections, contact labels, and stray separators for sparse data', () => {
  const tpl = readFileSync(new URL('../templates/swiss_grid_en.html', import.meta.url), 'utf8');
  const sparse = {
    schemaVersion: 1, locale: 'en',
    basics: { fullName: 'Sparse Person' },
    experience: [], education: [], projects: [], skills: [], languages: [], achievements: []
  };
  const html = renderTemplate(tpl, sparse);
  assert.ok(html.includes('Sparse Person'));
  assert.ok(!html.includes('Education'));
  assert.ok(!html.includes('Experience'));
  assert.ok(!html.includes('Selected Projects'));
  assert.ok(!html.includes('Skills & Languages'));
  assert.ok(!html.includes('GitHub:'));
  assert.ok(!html.includes('Video:'));
  assert.ok(!html.includes('\u00b7 \u00b7'));
  assert.ok(!html.includes('<ul>'));
  assert.ok(!html.includes('Source code and interactive demos'));
});

test('renderTemplate omits empty skill categories after filtering', () => {
  const tpl = readFileSync(new URL('../templates/swiss_grid_en.html', import.meta.url), 'utf8');
  const partial = {
    ...cvExample,
    skills: [
      { id: 's1', visible: true, tags: ['js'], name: 'Python', group: 'Systems' },
      { id: 's2', visible: false, tags: ['js'], name: 'Figma', group: 'Media' }
    ],
    languages: []
  };
  const html = renderCv(partial, { templateHtml: tpl });
  assert.ok(html.includes('Python'));
  assert.ok(!html.includes('Figma'));
  assert.ok(!html.includes('Media, Audio & HCI'));
  assert.ok(!html.includes('Docs & Workflows'));
});

test('renderTemplate omits empty highlights, links, and stray org separators', () => {
  const tpl = readFileSync(new URL('../templates/swiss_grid_en.html', import.meta.url), 'utf8');
  const messy = {
    ...cvExample,
    experience: [{ id: 'e1', visible: true, role: 'Dev', organization: '', date: '2024', highlights: ['', '  '] }],
    education: [{ id: 'ed1', visible: true, degree: 'BSc', institution: '', date: '2020' }],
    projects: [{ id: 'p1', visible: true, title: 'Proj', date: '2024', links: [{ label: '', url: '' }], highlights: [] }]
  };
  const html = renderTemplate(tpl, messy);
  assert.ok(!html.includes('<ul>'));
  assert.ok(!html.includes('<span class="org">,'));
  assert.ok(!html.includes('href=""'));
});

test('renderTemplate cleans orphan headers and separators in legacy templates without conditionals', () => {
  const sparse = {
    schemaVersion: 1, locale: 'en',
    basics: { fullName: 'Legacy Person', email: 'a@b.c' },
    experience: [], education: [], projects: [], skills: [], languages: [], achievements: []
  };
  const html = renderTemplate(sampleTemplate, sparse);
  assert.ok(html.includes('a@b.c'));
  assert.ok(!html.includes('Education'));
  assert.ok(!html.includes('Experience'));
  assert.ok(!html.includes('Projects'));
  assert.ok(!html.includes('GitHub:'));
  assert.ok(!html.includes('\u00b7 \u00b7'));
});

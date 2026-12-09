import test from 'node:test';
import assert from 'node:assert/strict';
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

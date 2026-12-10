import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exportCv } from './export.js';

const exampleUrl = new URL('../docs/cv_example.json', import.meta.url);
const exampleData = JSON.parse(readFileSync(exampleUrl, 'utf8'));

const swissGridEnHtml = readFileSync(new URL('../templates/swiss_grid_en.html', import.meta.url), 'utf8');

test('exportCv successfully exports HTML and produces artifact descriptors with quality checks', () => {
  const result = exportCv(exampleData, {
    templateName: 'swiss_grid',
    locale: 'en',
    templateHtml: swissGridEnHtml,
    pdf: true
  });

  assert.strictEqual(result.locale, 'en');
  assert.strictEqual(result.templateUsed, 'swiss_grid_en');
  assert.strictEqual(result.quality.valid, true);
  assert.ok(result.html.includes('Alex Example'));
  assert.ok(result.artifacts.html.filename.endsWith('.html'));
  assert.strictEqual(result.artifacts.pdf.requested, true);
});

test('exportCv in strict mode throws error when quality/validation errors are present', () => {
  const invalidData = {
    schemaVersion: 1,
    locale: 'en',
    basics: { fullName: '   ' }, // empty/whitespace fullName triggers assembly or quality check error
    experience: [],
    education: [],
    skills: [],
    projects: []
  };

  assert.throws(() => {
    exportCv(invalidData, {
      templateName: 'swiss_grid',
      locale: 'en',
      templateHtml: swissGridEnHtml,
      strict: true
    });
  });
});

test('exportCv surfaces quality warnings in quality object when sections are empty', () => {
  const result = exportCv(exampleData, {
    templateName: 'swiss_grid',
    locale: 'en',
    templateHtml: swissGridEnHtml,
    tags: ['non-existent-tag']
  });

  assert.strictEqual(result.quality.valid, true);
  assert.ok(result.quality.warnings.length > 0);
  assert.ok(result.quality.warnings.some(w => w.includes("Key section 'experience' is completely empty")));
});

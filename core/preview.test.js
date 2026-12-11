import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generatePreview, listSupportedTemplates } from './preview.js';

const exampleUrl = new URL('../docs/cv_example.json', import.meta.url);
const exampleData = JSON.parse(readFileSync(exampleUrl, 'utf8'));

const swissGridEnHtml = readFileSync(new URL('../templates/swiss_grid_en.html', import.meta.url), 'utf8');
const swissGridDeHtml = readFileSync(new URL('../templates/swiss_grid_de.html', import.meta.url), 'utf8');

test('generatePreview successfully generates preview with default template and locale', () => {
  const preview = generatePreview(exampleData, {
    templateName: 'swiss_grid',
    locale: 'en',
    templateHtml: swissGridEnHtml
  });

  assert.strictEqual(preview.locale, 'en');
  assert.strictEqual(preview.templateUsed, 'swiss_grid_en');
  assert.strictEqual(preview.quality.valid, true);
  assert.ok(preview.html.includes('Alex Example'));
  assert.ok(preview.html.includes('Junior Software Developer'));
});

test('generatePreview supports template and locale switching (switching to German)', () => {
  const previewDe = generatePreview(exampleData, {
    templateName: 'swiss_grid',
    locale: 'de',
    templateHtml: swissGridDeHtml
  });

  assert.strictEqual(previewDe.locale, 'de');
  assert.strictEqual(previewDe.templateUsed, 'swiss_grid_de');
  assert.strictEqual(previewDe.assembled.meta.fallbackUsed, true);
  assert.strictEqual(previewDe.quality.valid, true);
  assert.ok(previewDe.html.includes('Alex Example'));
});

test('generatePreview includes pre-export quality checks and selection tag options', () => {
  const previewFiltered = generatePreview(exampleData, {
    templateName: 'swiss_grid',
    locale: 'en',
    templateHtml: swissGridEnHtml,
    tags: ['non-existent']
  });

  assert.strictEqual(previewFiltered.quality.valid, true);
  assert.ok(previewFiltered.quality.warnings.some(w => w.includes("Key section 'experience' is completely empty")));
});

test('listSupportedTemplates returns expected template names', () => {
  const templates = listSupportedTemplates();
  assert.ok(templates.includes('swiss_grid_en'));
  assert.ok(templates.includes('swiss_grid_de'));
  assert.ok(templates.includes('clean_editorial_en'));
  assert.ok(templates.includes('clean_editorial_de'));
  assert.ok(templates.includes('tty_term_en'));
  assert.ok(templates.includes('tty_term_de'));
});

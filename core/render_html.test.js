import test from 'node:test';
import assert from 'node:assert/strict';
import { renderCv, renderSwissGrid, renderCleanEditorial } from './render_html.js';
import cvExample from '../docs/cv_example.json' with { type: 'json' };

test('renderSwissGrid produces valid HTML containing basics and sections', () => {
  const html = renderSwissGrid(cvExample);
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('Alex Example'));
  assert.ok(html.includes('Junior Software Developer'));
  assert.ok(html.includes('Education'));
  assert.ok(html.includes('Experience'));
  assert.ok(html.includes('Selected Projects'));
  assert.ok(html.includes('JavaScript'));
});

test('renderCleanEditorial produces valid HTML containing basics and sections', () => {
  const html = renderCleanEditorial(cvExample);
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('Alex Example'));
  assert.ok(html.includes('Ausbildung'));
  assert.ok(html.includes('Praxiserfahrung'));
  assert.ok(html.includes('JavaScript'));
});

test('renderCv high-level function runs assembly and renders swissGrid by default', () => {
  const html = renderCv(cvExample, { template: 'swissGrid', tags: ['js'] });
  assert.ok(html.includes('Alex Example'));
  assert.ok(html.includes('Sample CLI Tool'));
});

test('renderCv handles cleanEditorial template option', () => {
  const html = renderCv(cvExample, { template: 'cleanEditorial', tags: ['js'] });
  assert.ok(html.includes('Alex Example'));
  assert.ok(html.includes('Praxiserfahrung'));
});

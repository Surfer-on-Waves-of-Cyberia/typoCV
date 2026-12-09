import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { selectVisible } from './selection.js';

const exampleUrl = new URL('../docs/cv_example.json', import.meta.url);
const exampleData = JSON.parse(readFileSync(exampleUrl, 'utf8'));

test('selectVisible works correctly with docs/cv_example.json dataset structure', () => {
  // Test baseline where all example items have visible: true
  const result = selectVisible(exampleData);

  assert.strictEqual(result.schemaVersion, exampleData.schemaVersion);
  assert.strictEqual(result.locale, exampleData.locale);
  assert.strictEqual(result.basics.fullName, exampleData.basics.fullName);

  assert.strictEqual(result.experience.length, 1);
  assert.strictEqual(result.education.length, 1);
  assert.strictEqual(result.projects.length, 1);
  assert.strictEqual(result.skills.length, 1);
  assert.strictEqual(result.languages.length, 1);
  assert.strictEqual(result.achievements.length, 1);

  // Test when items are set to visible: false
  const modifiedData = JSON.parse(JSON.stringify(exampleData));
  modifiedData.experience[0].visible = false;
  modifiedData.skills[0].visible = false;

  const filteredResult = selectVisible(modifiedData);
  assert.strictEqual(filteredResult.experience.length, 0);
  assert.strictEqual(filteredResult.skills.length, 0);
  assert.strictEqual(filteredResult.education.length, 1);
});

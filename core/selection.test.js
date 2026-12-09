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

test('selectVisible handles optional OR-tag filtering correctly', () => {
  // 1. No tags option or empty tags array -> fallback to default visible behavior
  const defaultResult = selectVisible(exampleData, { tags: [] });
  assert.strictEqual(defaultResult.experience.length, 1);
  assert.strictEqual(defaultResult.education.length, 1);

  // 2. Matching single active tag ('js') present in experience, projects, skills
  const jsResult = selectVisible(exampleData, { tags: ['js'] });
  assert.strictEqual(jsResult.experience.length, 1); // tags: ["js", "tooling"]
  assert.strictEqual(jsResult.projects.length, 1);   // tags: ["js"]
  assert.strictEqual(jsResult.skills.length, 1);     // tags: ["js"]
  assert.strictEqual(jsResult.education.length, 0);  // tags: ["cs"]
  assert.strictEqual(jsResult.languages.length, 0);  // tags: ["languages"]

  // 3. Matching multiple OR tags ('cs' or 'languages')
  const multiResult = selectVisible(exampleData, { tags: ['cs', 'languages'] });
  assert.strictEqual(multiResult.education.length, 1);
  assert.strictEqual(multiResult.languages.length, 1);
  assert.strictEqual(multiResult.experience.length, 0);

  // 4. Non-matching tags
  const noneResult = selectVisible(exampleData, { tags: ['nonexistent'] });
  assert.strictEqual(noneResult.experience.length, 0);
  assert.strictEqual(noneResult.education.length, 0);

  // 5. Synthetic edge case fixture testing interaction with visible and missing tags
  const syntheticFixture = {
    schemaVersion: 1,
    locale: 'en',
    basics: { fullName: 'Test' },
    experience: [
      { id: 'e1', visible: true, tags: ['frontend'], role: 'A' }, // matches active tag 'frontend'
      { id: 'e2', visible: true, tags: ['backend'], role: 'B' },  // does not match active tag
      { id: 'e3', visible: false, tags: ['frontend'], role: 'C' }, // visible: false, should be filtered out despite matching tag
      { id: 'e4', visible: true, role: 'D' }                     // no tags array, should be filtered out when tags filtering is active
    ],
    education: [],
    projects: [],
    skills: [],
    languages: [],
    achievements: []
  };

  const syntheticResult = selectVisible(syntheticFixture, { tags: ['frontend'] });
  assert.strictEqual(syntheticResult.experience.length, 1);
  assert.strictEqual(syntheticResult.experience[0].id, 'e1');
});

test('selectVisible handles manual include and exclude overrides correctly', () => {
  // 1. Explicit include override on cv_example.json where an item is set to visible: false
  const modifiedExample = JSON.parse(JSON.stringify(exampleData));
  modifiedExample.experience[0].visible = false; // exp-01 is now visible: false

  // Without include override, experience should be empty
  const baseFiltered = selectVisible(modifiedExample);
  assert.strictEqual(baseFiltered.experience.length, 0);

  // With include override for 'exp-01', it should be included despite visible: false
  const includedResult = selectVisible(modifiedExample, { include: ['exp-01'] });
  assert.strictEqual(includedResult.experience.length, 1);
  assert.strictEqual(includedResult.experience[0].id, 'exp-01');

  // 2. Explicit exclude override on cv_example.json where an item has visible: true
  const excludedResult = selectVisible(exampleData, { exclude: ['exp-01'] });
  assert.strictEqual(excludedResult.experience.length, 0);

  // 3. Synthetic fixture testing priority rules (exclude > include > visible/tags)
  const overrideFixture = {
    schemaVersion: 1,
    locale: 'en',
    basics: { fullName: 'Override Test' },
    experience: [
      { id: 'item-vis-false-inc', visible: false, tags: [], role: 'Should Include' },
      { id: 'item-vis-true-exc', visible: true, tags: ['js'], role: 'Should Exclude' },
      { id: 'item-vis-false-conflict', visible: false, tags: [], role: 'Conflict' }
    ],
    education: [],
    projects: [],
    skills: [],
    languages: [],
    achievements: []
  };

  const overrideResult = selectVisible(overrideFixture, {
    tags: ['js'],
    include: ['item-vis-false-inc', 'item-vis-false-conflict'],
    exclude: ['item-vis-true-exc', 'item-vis-false-conflict'] // exclude takes precedence over include
  });

  const ids = overrideResult.experience.map(item => item.id);
  assert.deepStrictEqual(ids, ['item-vis-false-inc']);
});


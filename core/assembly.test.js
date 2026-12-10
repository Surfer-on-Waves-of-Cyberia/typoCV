import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assembleCv, assembleWithPreset } from './assembly.js';

const exampleUrl = new URL('../docs/cv_example.json', import.meta.url);
const exampleData = JSON.parse(readFileSync(exampleUrl, 'utf8'));

test('assembleCv works correctly with docs/cv_example.json and default options', () => {
  const assembled = assembleCv(exampleData);

  assert.strictEqual(assembled.schemaVersion, exampleData.schemaVersion);
  assert.strictEqual(assembled.locale, 'en');
  assert.strictEqual(assembled.basics.fullName, 'Alex Example');
  assert.strictEqual(assembled.meta.selectedLocale, 'en');
  assert.strictEqual(assembled.meta.fallbackUsed, false);

  assert.strictEqual(assembled.experience.length, 1);
  assert.strictEqual(assembled.education.length, 1);
  assert.strictEqual(assembled.projects.length, 1);
});

test('assembleCv handles locale selection and fallback behavior correctly', () => {
  // 1. Explicit matching locale option
  const assembledEn = assembleCv(exampleData, { locale: 'en' });
  assert.strictEqual(assembledEn.locale, 'en');
  assert.strictEqual(assembledEn.meta.selectedLocale, 'en');
  assert.strictEqual(assembledEn.meta.fallbackUsed, false);

  // 2. Requested alternative locale (e.g. 'de') when dataset default is 'en'
  const assembledDe = assembleCv(exampleData, { locale: 'de' });
  assert.strictEqual(assembledDe.locale, 'de');
  assert.strictEqual(assembledDe.meta.selectedLocale, 'de');
  assert.strictEqual(assembledDe.meta.fallbackUsed, true);
});

test('assembleCv integrates selection options (tags, include, exclude)', () => {
  // Filter by tag 'js'
  const assembledJs = assembleCv(exampleData, { tags: ['js'] });
  assert.strictEqual(assembledJs.experience.length, 1);
  assert.strictEqual(assembledJs.projects.length, 1);
  assert.strictEqual(assembledJs.education.length, 0); // tags ['cs']

  // Manual exclude override
  const assembledExcluded = assembleCv(exampleData, { exclude: ['exp-01'] });
  assert.strictEqual(assembledExcluded.experience.length, 0);
});

test('assembleCv validates input data and throws on invalid schema by default', () => {
  const invalidData = { ...exampleData, schemaVersion: 999 };

  assert.throws(() => {
    assembleCv(invalidData);
  }, /CV data validation failed during assembly/);

  // When validate: false is passed, it should not throw
  const skipped = assembleCv(invalidData, { validate: false });
  assert.strictEqual(skipped.schemaVersion, 999);
});

test('assembleCv handles synthetic edge-case fixtures correctly', () => {
  const syntheticFixture = {
    schemaVersion: 1,
    locale: 'de',
    basics: { fullName: 'Muster Person' },
    experience: [],
    education: [],
    projects: [],
    skills: [],
    languages: [],
    achievements: []
  };

  const assembled = assembleCv(syntheticFixture, { locale: 'de' });
  assert.strictEqual(assembled.locale, 'de');
  assert.strictEqual(assembled.basics.fullName, 'Muster Person');
  assert.strictEqual(assembled.meta.fallbackUsed, false);
});

test('assembleWithPreset handles valid presets, missing presets, validation, and include/exclude/tag precedence', () => {
  const dataWithPresets = {
    ...exampleData,
    presets: {
      devEn: {
        locale: 'en',
        tags: ['js'],
        include: ['exp-01']
      },
      devDe: {
        locale: 'de',
        tags: ['cs'],
        exclude: ['edu-01']
      }
    }
  };

  // 1. Valid preset assembly
  const assembledDevEn = assembleWithPreset(dataWithPresets, 'devEn');
  assert.strictEqual(assembledDevEn.locale, 'en');
  assert.strictEqual(assembledDevEn.experience.length, 1);

  // 2. Missing preset throws error
  assert.throws(() => {
    assembleWithPreset(dataWithPresets, 'nonExistent');
  }, /Build preset 'nonExistent' not found/);

  // 3. Invalid CV schema with presets throws error
  const invalidDataWithPresets = { ...dataWithPresets, schemaVersion: 999 };
  assert.throws(() => {
    assembleWithPreset(invalidDataWithPresets, 'devEn');
  }, /CV data validation failed during preset assembly/);

  // 4. Preset tag filtering & exclude/include precedence
  const assembledDevDe = assembleWithPreset(dataWithPresets, 'devDe');
  assert.strictEqual(assembledDevDe.locale, 'de');
  assert.strictEqual(assembledDevDe.meta.fallbackUsed, true);
  assert.strictEqual(assembledDevDe.education.length, 0); // excluded
});

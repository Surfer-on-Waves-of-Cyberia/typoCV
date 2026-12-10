import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assembleCv } from './assembly.js';
import { checkAssembledCv } from './quality_checks.js';

const exampleUrl = new URL('../docs/cv_example.json', import.meta.url);
const exampleData = JSON.parse(readFileSync(exampleUrl, 'utf8'));

test('checkAssembledCv passes cleanly on valid assembled profiles (clean editorial profile)', () => {
  const assembled = assembleCv(exampleData);
  const checkResult = checkAssembledCv(assembled);

  assert.strictEqual(checkResult.valid, true);
  assert.strictEqual(checkResult.errors.length, 0);
  // May have 0 or minor informational warnings, but should be valid
});

test('checkAssembledCv detects empty key sections after tag/override filtering', () => {
  // Filter out everything using non-matching tag
  const assembled = assembleCv(exampleData, { tags: ['non-existent-tag'] });
  const checkResult = checkAssembledCv(assembled);

  assert.strictEqual(checkResult.valid, true); // missing sections are warnings, not hard errors unless basic.fullName missing
  assert.ok(checkResult.warnings.some(w => w.includes("Key section 'experience' is completely empty")));
  assert.ok(checkResult.warnings.some(w => w.includes("Key section 'education' is completely empty")));
  assert.ok(checkResult.warnings.some(w => w.includes("Key section 'skills' is completely empty")));
  assert.ok(checkResult.warnings.some(w => w.includes("Key section 'projects' is completely empty")));
});

test('checkAssembledCv warns on missing or incomplete localized fields and contact essentials', () => {
  const incompleteProfile = {
    schemaVersion: 1,
    locale: 'en',
    basics: {
      fullName: 'Test User',
      email: '',
      phone: '',
      summary: '',
      currentRole: ''
    },
    experience: [
      { id: 'exp-1', role: '', organization: '', date: '' }
    ],
    education: [],
    skills: [],
    projects: []
  };

  const checkResult = checkAssembledCv(incompleteProfile);
  assert.strictEqual(checkResult.valid, true); // fullName is present, so valid
  assert.ok(checkResult.warnings.some(w => w.includes('Missing contact essentials')));
  assert.ok(checkResult.warnings.some(w => w.includes('Missing profile summary and currentRole')));
  assert.ok(checkResult.warnings.some(w => w.includes("is missing 'role'")));
});

test('checkAssembledCv detects missing critical errors like missing fullName', () => {
  const invalidProfile = {
    schemaVersion: 1,
    locale: 'en',
    basics: {
      fullName: ''
    },
    experience: [],
    education: [],
    skills: [],
    projects: []
  };

  const checkResult = checkAssembledCv(invalidProfile);
  assert.strictEqual(checkResult.valid, false);
  assert.ok(checkResult.errors.some(e => e.includes('fullName')));
});

test('checkAssembledCv warns on oversized item counts', () => {
  const oversizedProfile = {
    schemaVersion: 1,
    locale: 'en',
    basics: { fullName: 'Busy Person', email: 'test@example.com' },
    experience: Array.from({ length: 12 }, (_, i) => ({ id: `exp-${i}`, role: 'Dev', organization: 'Corp', date: '2020' })),
    education: [],
    skills: [],
    projects: []
  };

  const checkResult = checkAssembledCv(oversizedProfile);
  assert.strictEqual(checkResult.valid, true);
  assert.ok(checkResult.warnings.some(w => w.includes("Oversized item count in 'experience'")));
});

test('checkAssembledCv is non-mutating (does not modify input assembled profile object)', () => {
  const assembled = assembleCv(exampleData);
  const snapshotBefore = JSON.stringify(assembled);

  checkAssembledCv(assembled);

  const snapshotAfter = JSON.stringify(assembled);
  assert.strictEqual(snapshotAfter, snapshotBefore);
});

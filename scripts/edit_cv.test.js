import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createEmptyProfile } from '../core/editor.js';

test('CLI helpers scripts/edit_cv.js - validate, init, and edit workflows', async (t) => {
  const testCvPath = 'user/test_cli_cv.json';

  // Cleanup before test
  if (fs.existsSync(testCvPath)) {
    fs.unlinkSync(testCvPath);
  }

  t.after(() => {
    if (fs.existsSync(testCvPath)) {
      fs.unlinkSync(testCvPath);
    }
  });

  // 1. Test validate missing file fails
  const resMissing = spawnSync('node', ['scripts/edit_cv.js', 'validate', '--input', testCvPath]);
  assert.notEqual(resMissing.status, 0);

  // 2. Test init subcommand with dry-run
  const resInitDry = spawnSync('node', ['scripts/edit_cv.js', 'init', '--input', testCvPath, '--dry-run']);
  assert.equal(resInitDry.status, 0);
  assert.equal(fs.existsSync(testCvPath), false);

  // 3. Test init subcommand writes file
  const resInit = spawnSync('node', ['scripts/edit_cv.js', 'init', '--input', testCvPath, '--locale', 'de']);
  assert.equal(resInit.status, 0);
  assert.equal(fs.existsSync(testCvPath), true);

  // 4. Test validate valid file
  const resValidate = spawnSync('node', ['scripts/edit_cv.js', 'validate', '--input', testCvPath]);
  assert.equal(resValidate.status, 0);

  // 5. Test set-field (locale)
  const resSetField = spawnSync('node', ['scripts/edit_cv.js', 'set-field', '--input', testCvPath, '--field', 'locale', '--value', 'en']);
  assert.equal(resSetField.status, 0);

  const parsed1 = JSON.parse(fs.readFileSync(testCvPath, 'utf8'));
  assert.equal(parsed1.locale, 'en');

  // 6. Test set-basics
  const resSetBasics = spawnSync('node', ['scripts/edit_cv.js', 'set-basics', '--input', testCvPath, '--updates', JSON.stringify({ fullName: 'Alice Test' })]);
  assert.equal(resSetBasics.status, 0);

  const parsed2 = JSON.parse(fs.readFileSync(testCvPath, 'utf8'));
  assert.equal(parsed2.basics.fullName, 'Alice Test');

  // 7. Test add-item
  const newItem = {
    id: 'exp-1',
    visible: true,
    role: 'Developer',
    organization: 'Acme Corp',
    date: '2023 - Present'
  };
  const resAddItem = spawnSync('node', ['scripts/edit_cv.js', 'add-item', '--input', testCvPath, '--section', 'experience', '--data', JSON.stringify(newItem)]);
  assert.equal(resAddItem.status, 0);

  const parsed3 = JSON.parse(fs.readFileSync(testCvPath, 'utf8'));
  assert.equal(parsed3.experience.length, 1);
  assert.equal(parsed3.experience[0].id, 'exp-1');

  // 8. Test update-item
  const resUpdateItem = spawnSync('node', ['scripts/edit_cv.js', 'update-item', '--input', testCvPath, '--section', 'experience', '--id', 'exp-1', '--data', JSON.stringify({ role: 'Senior Developer' })]);
  assert.equal(resUpdateItem.status, 0);

  const parsed4 = JSON.parse(fs.readFileSync(testCvPath, 'utf8'));
  assert.equal(parsed4.experience[0].role, 'Senior Developer');

  // 9. Test reorder-item (adding second item then reordering)
  const secondItem = {
    id: 'exp-2',
    visible: true,
    role: 'Junior Dev',
    organization: 'Startup',
    date: '2021 - 2023'
  };
  spawnSync('node', ['scripts/edit_cv.js', 'add-item', '--input', testCvPath, '--section', 'experience', '--data', JSON.stringify(secondItem)]);

  const resReorder = spawnSync('node', ['scripts/edit_cv.js', 'reorder-item', '--input', testCvPath, '--section', 'experience', '--id', 'exp-2', '--index', '0']);
  assert.equal(resReorder.status, 0);

  const parsed5 = JSON.parse(fs.readFileSync(testCvPath, 'utf8'));
  assert.equal(parsed5.experience[0].id, 'exp-2');

  // 10. Test remove-item
  const resRemove = spawnSync('node', ['scripts/edit_cv.js', 'remove-item', '--input', testCvPath, '--section', 'experience', '--id', 'exp-1']);
  assert.equal(resRemove.status, 0);

  const parsed6 = JSON.parse(fs.readFileSync(testCvPath, 'utf8'));
  assert.equal(parsed6.experience.length, 1);
  assert.equal(parsed6.experience[0].id, 'exp-2');
});

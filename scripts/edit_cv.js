import fs from 'node:fs';
import path from 'node:path';
import { validateCv } from '../core/validate_cv.js';
import {
  createEmptyProfile,
  updateBasics,
  updateProfileField,
  addItem,
  removeItem,
  updateItem,
  reorderItem
} from '../core/editor.js';

/**
 * CLI Helper Script for typoCV (scripts/edit_cv.js)
 * Provides subcommands to validate, initialize, and edit user/cv.json using core/editor.js and core/validate_cv.js.
 */

function printUsage() {
  console.log(`
Usage: node scripts/edit_cv.js <subcommand> [options]

Subcommands:
  validate          Validate a CV JSON file against the schema
  init              Create a new empty CV profile
  set-basics        Update basics fields (e.g. --full-name, --current-role, --email, etc. or --updates JSON)
  set-field         Update any profile field by dot-notation path (e.g. --field basics.fullName --value "Jane Doe")
  add-item          Add an item to a collection section (e.g. --section experience --data '{"id": "exp-1", ...}')
  update-item       Update an existing item in a collection section by ID (e.g. --section experience --id exp-1 --data '{"role": "Lead"}')
  remove-item       Remove an item by ID from a collection section (e.g. --section experience --id exp-1)
  reorder-item      Reorder an item within a collection section by ID to a new index (e.g. --section experience --id exp-1 --index 0)

Common Options:
  --input <path>    Path to input CV JSON file (default: user/cv.json)
  --dry-run         Preview changes / validation without writing to disk
  --force           Overwrite existing file (for 'init')
  --locale <code3>  Locale for initialized profile (default: en)
  --field <path>    Field path for set-field
  --value <val>     Field value for set-field
  --section <name>  Section name (experience, education, projects, skills, languages, achievements)
  --id <id>         Item ID
  --index <num>     Target integer index for reorder-item
  --data <json>     JSON string representing item data or updates
  --updates <json>  JSON string representing basics updates
`);
}

function parseArgs() {
  const args = process.argv.slice(2);
  const subcommand = args[0];
  const options = {
    input: 'user/cv.json',
    dryRun: false,
    force: false,
    locale: 'en',
    field: undefined,
    value: undefined,
    section: undefined,
    id: undefined,
    index: undefined,
    data: undefined,
    updates: undefined
  };

  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case '--input':
        options.input = args[++i];
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--force':
        options.force = true;
        break;
      case '--locale':
        options.locale = args[++i];
        break;
      case '--field':
        options.field = args[++i];
        break;
      case '--value':
        options.value = args[++i];
        break;
      case '--section':
        options.section = args[++i];
        break;
      case '--id':
        options.id = args[++i];
        break;
      case '--index':
        options.index = parseInt(args[++i], 10);
        break;
      case '--data':
        options.data = args[++i];
        break;
      case '--updates':
        options.updates = args[++i];
        break;
      default:
        console.warn(`Warning: Unknown argument ${args[i]}`);
    }
  }

  return { subcommand, options };
}

function readProfile(inputPath) {
  const resolved = path.resolve(inputPath);
  if (!fs.existsSync(resolved)) {
    console.error(`Error: CV file not found at ${resolved}`);
    process.exit(1);
  }
  try {
    const content = fs.readFileSync(resolved, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error(`Error: Failed to read or parse JSON from ${resolved}:`, err.message);
    process.exit(1);
  }
}

function writeProfile(inputPath, profile, dryRun) {
  const resolved = path.resolve(inputPath);
  const jsonOutput = JSON.stringify(profile, null, 2) + '\n';
  
  if (dryRun) {
    console.log(`[DRY RUN] Would write updated profile to ${resolved}:`);
    console.log(jsonOutput);
    return;
  }

  try {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, jsonOutput, 'utf8');
    console.log(`Successfully updated CV profile at ${resolved}`);
  } catch (err) {
    console.error(`Error: Failed to write to ${resolved}:`, err.message);
    process.exit(1);
  }
}

function parseJsonOrString(val) {
  if (val === undefined) return undefined;
  try {
    return JSON.parse(val);
  } catch {
    return val;
  }
}

function main() {
  const { subcommand, options } = parseArgs();

  if (!subcommand || subcommand === '--help' || subcommand === '-h') {
    printUsage();
    process.exit(0);
  }

  switch (subcommand) {
    case 'validate': {
      const resolved = path.resolve(options.input);
      if (!fs.existsSync(resolved)) {
        console.error(`Error: CV file not found at ${resolved}`);
        process.exit(1);
      }
      const profile = readProfile(options.input);
      const validation = validateCv(profile);
      if (!validation.valid) {
        console.error(`Validation failed for ${options.input}:`);
        for (const e of validation.errors) {
          console.error(`  - ${e.path}: ${e.message}`);
        }
        process.exit(1);
      }
      console.log(`CV at ${options.input} is valid!`);
      break;
    }

    case 'init': {
      const resolved = path.resolve(options.input);
      if (fs.existsSync(resolved) && !options.force) {
        console.error(`Error: File already exists at ${resolved}. Use --force to overwrite.`);
        process.exit(1);
      }
      let profile;
      try {
        profile = createEmptyProfile({ locale: options.locale });
      } catch (err) {
        console.error(`Error creating empty profile:`, err.message);
        process.exit(1);
      }
      writeProfile(options.input, profile, options.dryRun);
      break;
    }

    case 'set-basics': {
      const profile = readProfile(options.input);
      let updates = {};
      if (options.updates) {
        try {
          updates = JSON.parse(options.updates);
        } catch (err) {
          console.error(`Error: Invalid JSON for --updates:`, err.message);
          process.exit(1);
        }
      } else if (options.field && options.value !== undefined) {
        updates = { [options.field]: parseJsonOrString(options.value) };
      } else {
        console.error(`Error: provide either --updates '<json>' or --field <key> --value <val>`);
        process.exit(1);
      }

      let updated;
      try {
        updated = updateBasics(profile, updates);
      } catch (err) {
        console.error(`Error updating basics:`, err.message);
        process.exit(1);
      }
      writeProfile(options.input, updated, options.dryRun);
      break;
    }

    case 'set-field': {
      if (!options.field || options.value === undefined) {
        console.error(`Error: --field and --value are required for set-field`);
        process.exit(1);
      }
      const profile = readProfile(options.input);
      const val = parseJsonOrString(options.value);
      let updated;
      try {
        updated = updateProfileField(profile, options.field, val);
      } catch (err) {
        console.error(`Error updating field:`, err.message);
        process.exit(1);
      }
      writeProfile(options.input, updated, options.dryRun);
      break;
    }

    case 'add-item': {
      if (!options.section || !options.data) {
        console.error(`Error: --section and --data are required for add-item`);
        process.exit(1);
      }
      const profile = readProfile(options.input);
      let item;
      try {
        item = JSON.parse(options.data);
      } catch (err) {
        console.error(`Error: Invalid JSON for --data:`, err.message);
        process.exit(1);
      }

      let updated;
      try {
        updated = addItem(profile, options.section, item);
      } catch (err) {
        console.error(`Error adding item:`, err.message);
        process.exit(1);
      }
      writeProfile(options.input, updated, options.dryRun);
      break;
    }

    case 'update-item': {
      if (!options.section || !options.id || !options.data) {
        console.error(`Error: --section, --id, and --data are required for update-item`);
        process.exit(1);
      }
      const profile = readProfile(options.input);
      let updates;
      try {
        updates = JSON.parse(options.data);
      } catch (err) {
        console.error(`Error: Invalid JSON for --data:`, err.message);
        process.exit(1);
      }

      let updated;
      try {
        updated = updateItem(profile, options.section, options.id, updates);
      } catch (err) {
        console.error(`Error updating item:`, err.message);
        process.exit(1);
      }
      writeProfile(options.input, updated, options.dryRun);
      break;
    }

    case 'remove-item': {
      if (!options.section || !options.id) {
        console.error(`Error: --section and --id are required for remove-item`);
        process.exit(1);
      }
      const profile = readProfile(options.input);
      let updated;
      try {
        updated = removeItem(profile, options.section, options.id);
      } catch (err) {
        console.error(`Error removing item:`, err.message);
        process.exit(1);
      }
      writeProfile(options.input, updated, options.dryRun);
      break;
    }

    case 'reorder-item': {
      if (!options.section || !options.id || options.index === undefined || isNaN(options.index)) {
        console.error(`Error: --section, --id, and valid numeric --index are required for reorder-item`);
        process.exit(1);
      }
      const profile = readProfile(options.input);
      let updated;
      try {
        updated = reorderItem(profile, options.section, options.id, options.index);
      } catch (err) {
        console.error(`Error reordering item:`, err.message);
        process.exit(1);
      }
      writeProfile(options.input, updated, options.dryRun);
      break;
    }

    default:
      console.error(`Unknown subcommand: ${subcommand}`);
      printUsage();
      process.exit(1);
  }
}

main();

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateCv } from '../core/validate_cv.js';
import { assembleCv, assembleWithPreset } from '../core/assembly.js';
import { renderCv } from '../core/render_html.js';

/**
 * Thin Node ESM bridge script for typoCV build and render workflows.
 * Reads JSON input, validates, assembles, loads HTML template file from templates/, and renders output via core/render_html.js.
 */

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    input: 'user/cv.json',
    template: 'swiss_grid_en',
    preset: undefined,
    locale: undefined,
    tags: [],
    include: [],
    exclude: [],
    outDir: 'user/out',
    pdf: false
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--input':
        options.input = args[++i];
        break;
      case '--template':
        options.template = args[++i];
        break;
      case '--preset':
        options.preset = args[++i];
        break;
      case '--locale':
        options.locale = args[++i];
        break;
      case '--tags':
        options.tags = args[++i].split(',').map(t => t.trim()).filter(Boolean);
        break;
      case '--include':
        options.include = args[++i].split(',').map(id => id.trim()).filter(Boolean);
        break;
      case '--exclude':
        options.exclude = args[++i].split(',').map(id => id.trim()).filter(Boolean);
        break;
      case '--out-dir':
        options.outDir = args[++i];
        break;
      case '--pdf':
        options.pdf = true;
        break;
      default:
        console.warn(`Unknown argument: ${args[i]}`);
    }
  }
  return options;
}

function main() {
  const opts = parseArgs();

  const inputPath = path.resolve(opts.input);
  if (!fs.existsSync(inputPath)) {
    console.error(`Error: Input CV file not found at ${inputPath}`);
    process.exit(1);
  }

  let cvRaw;
  try {
    cvRaw = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  } catch (err) {
    console.error(`Error: Failed to parse JSON from ${inputPath}:`, err.message);
    process.exit(1);
  }

  // 1. Validate
  const validation = validateCv(cvRaw);
  if (!validation.valid) {
    console.error(`Error: CV validation failed for ${opts.input}:`);
    for (const e of validation.errors) {
      console.error(`  - ${e.path}: ${e.message}`);
    }
    process.exit(1);
  }

  // 2. Assemble (via preset or direct assembly, supporting explicit CLI overrides)
  let assembled;
  try {
    let presetConfig = {};
    if (opts.preset) {
      const presets = cvRaw.presets || {};
      if (!presets[opts.preset]) {
        console.error(`Error: Build preset '${opts.preset}' not found in cvData.presets`);
        process.exit(1);
      }
      presetConfig = presets[opts.preset];
    }

    const assemblyArgs = {
      locale: opts.locale !== undefined ? opts.locale : presetConfig.locale,
      tags: opts.tags.length > 0 ? opts.tags : (presetConfig.tags || []),
      include: opts.include.length > 0 ? opts.include : (presetConfig.include || []),
      exclude: opts.exclude.length > 0 ? opts.exclude : (presetConfig.exclude || []),
      validate: false
    };

    assembled = assembleCv(cvRaw, assemblyArgs);
  } catch (err) {
    console.error(`Error: CV assembly failed:`, err.message);
    process.exit(1);
  }

  // 3. Load template file dynamically from templates/
  const templateFilename = opts.template.endsWith('.html') ? opts.template : `${opts.template}.html`;
  const templatePath = path.resolve('templates', templateFilename);
  if (!fs.existsSync(templatePath)) {
    console.error(`Error: Template not found at ${templatePath}`);
    process.exit(1);
  }

  let templateHtml;
  try {
    templateHtml = fs.readFileSync(templatePath, 'utf8');
  } catch (err) {
    console.error(`Error: Failed to read template file at ${templatePath}:`, err.message);
    process.exit(1);
  }

  let htmlOutput;
  try {
    htmlOutput = renderCv(assembled, {
      templateHtml,
      preassembled: true
    });
  } catch (err) {
    console.error(`Error: HTML rendering failed:`, err.message);
    process.exit(1);
  }

  // 4. Output write
  const outDir = path.resolve(opts.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const baseTemplateName = path.basename(templateFilename, '.html');
  const outFilename = `cv_${baseTemplateName}.html`;
  const outFilePath = path.join(outDir, outFilename);

  fs.writeFileSync(outFilePath, htmlOutput, 'utf8');
  console.log(`Built HTML CV: ${outFilePath}`);

  if (opts.pdf) {
    const outPdfPath = outFilePath.replace(/\.html$/, '.pdf');
    console.log(`Generating PDF via weasyprint: ${outPdfPath}...`);
    try {
      const result = spawnSync('weasyprint', [outFilePath, outPdfPath], { stdio: 'inherit' });
      if (result.error) {
        throw result.error;
      }
      if (result.status !== 0) {
        console.error(`Error: weasyprint exited with status ${result.status}`);
        process.exit(1);
      }
      console.log(`Built PDF CV: ${outPdfPath}`);
    } catch (err) {
      console.error(`Error: Failed to generate PDF via weasyprint:`, err.message);
      process.exit(1);
    }
  }
}

main();

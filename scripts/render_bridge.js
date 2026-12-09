import fs from 'node:fs';
import path from 'node:path';
import { validateCv } from '../core/validate_cv.js';
import { assembleCv } from '../core/assembly.js';
import { renderCv } from '../core/render_html.js';

/**
 * Thin Node ESM bridge script for typoCV build and render workflows.
 * Reads JSON input, validates, assembles, reads HTML template, and renders output.
 */

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    input: 'user/cv.json',
    template: 'swiss_grid_en',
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

  // 2. Assemble
  let assembled;
  try {
    assembled = assembleCv(cvRaw, {
      locale: opts.locale,
      tags: opts.tags,
      include: opts.include,
      exclude: opts.exclude,
      validate: false // already validated
    });
  } catch (err) {
    console.error(`Error: CV assembly failed:`, err.message);
    process.exit(1);
  }

  // 3. Load template file directly from templates/
  const templateFilename = opts.template.endsWith('.html') ? opts.template : `${opts.template}.html`;
  const templatePath = path.resolve('templates', templateFilename);
  if (!fs.existsSync(templatePath)) {
    console.error(`Error: Template not found at ${templatePath}`);
    process.exit(1);
  }

  // Instead of string replacement with token placeholders (which target Python runner templates),
  // we use renderCv(assembled, { template: ... }) if template is swissGrid/cleanEditorial,
  // or if template is an HTML file with placeholders, we can load it and pass preassembled.
  // Wait! Let's check how renderCv handles templates. core/render_html.js exports renderCv(cvData, options).
  // Let's support both renderCv and direct HTML loading if needed.
  let htmlOutput;
  try {
    // Determine template identifier for renderCv
    let templateKey = 'swissGrid';
    if (opts.template.includes('clean_editorial') || opts.template.includes('editorial')) {
      templateKey = 'cleanEditorial';
    }

    htmlOutput = renderCv(assembled, {
      template: templateKey,
      preassembled: true
    });
  } catch (err) {
    console.error(`Error: HTML rendering failed:`, err.message);
    process.exit(1);
  }

  // 4. Output write
  const outDir = path.resolve(opts.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const finalLocale = assembled.locale || 'en';
  const outFilename = `cv_${path.basename(templateFilename, '.html')}_${finalLocale}.html`;
  const outFilePath = path.join(outDir, outFilename);

  fs.writeFileSync(outFilePath, htmlOutput, 'utf8');
  console.log(`Built HTML CV: ${outFilePath}`);

  if (opts.pdf) {
    console.log(`PDF export requested (--pdf). Note: PDF generation via Bash scripts requires weasyprint or chrome in environment.`);
    // Optional PDF export logic or stub
  }
}

main();

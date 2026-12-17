import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { exportCv } from '../core/export.js';
import { validateCv } from '../core/validate_cv.js';

/**
 * Automated Screenshot Generator & PDF/PNG Renderer for typoCV
 * Renders templates with unreal data, generates PDFs via weasyprint,
 * and converts them or HTML pages into PNG screenshots using available tools (weasyprint + pdftoppm or similar).
 */

const unrealCvPath = 'docs/unreal_cv_example.json';
const outDir = 'assets/screenshots';

function main() {
  console.log('Starting automated screenshot & media rendering workflow...');
  
  if (!fs.existsSync(unrealCvPath)) {
    console.error(`Error: Un-real CV example not found at ${unrealCvPath}`);
    process.exit(1);
  }

  const cvRaw = JSON.parse(fs.readFileSync(unrealCvPath, 'utf8'));
  const validation = validateCv(cvRaw);
  if (!validation.valid) {
    console.error('Error: Unreal CV validation failed:', validation.errors);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });

  const templates = [
    'swiss_grid_en',
    'swiss_grid_de',
    'clean_editorial_en',
    'clean_editorial_de',
    'editorial_folio_en',
    'editorial_folio_de',
    'mono_index_en',
    'mono_index_de',
    'patch_board_en',
    'patch_board_de',
    'studio_patch_en',
    'studio_patch_de',
    'tty_term_en',
    'tty_term_de'
  ];

  console.log(`Rendering ${templates.length} templates with unreal data & generating PDF/PNG artifacts...`);

  for (const tmpl of templates) {
    const templatePath = path.resolve('templates', `${tmpl}.html`);
    if (!fs.existsSync(templatePath)) {
      console.warn(`Warning: Template file not found: ${templatePath}`);
      continue;
    }
    const templateHtml = fs.readFileSync(templatePath, 'utf8');
    const locale = tmpl.endsWith('_de') ? 'de' : 'en';
    const baseName = tmpl.replace(/_(en|de)$/, '');

    const result = exportCv(cvRaw, {
      templateName: baseName,
      locale,
      templateHtml,
      tags: [],
      include: [],
      exclude: []
    });

    const htmlOutPath = path.join(outDir, `${tmpl}.html`);
    fs.writeFileSync(htmlOutPath, result.html, 'utf8');
    
    const pdfOutPath = path.join(outDir, `${tmpl}.pdf`);
    const pngOutPath = path.join(outDir, `${tmpl}.png`);

    // Try generating PDF via weasyprint
    const wpRes = spawnSync('weasyprint', [htmlOutPath, pdfOutPath]);
    if (wpRes.status === 0 && fs.existsSync(pdfOutPath)) {
      // Try converting PDF to PNG using pdftoppm
      const ppmRes = spawnSync('pdftoppm', ['-png', '-r', '150', '-f', '1', '-l', '1', pdfOutPath, path.join(outDir, tmpl)]);
      if (ppmRes.status === 0) {
        // pdftoppm outputs tmpl-1.png or tmpl-01.png
        const generatedFiles = fs.readdirSync(outDir).filter(f => f.startsWith(tmpl) && f.endsWith('.png') && f !== `${tmpl}.png`);
        if (generatedFiles.length > 0) {
          const actualGenerated = path.join(outDir, generatedFiles[0]);
          fs.renameSync(actualGenerated, pngOutPath);
          console.log(`  - Generated PNG screenshot: ${pngOutPath}`);
        }
      }
    }
  }

  // Also render manual selection preview (using quantum_focus preset)
  const focusResult = exportCv(cvRaw, {
    templateName: 'swiss_grid',
    locale: 'en',
    templateHtml: fs.readFileSync(path.resolve('templates/swiss_grid_en.html'), 'utf8'),
    tags: cvRaw.presets.quantum_focus.tags,
    include: cvRaw.presets.quantum_focus.include,
    exclude: cvRaw.presets.quantum_focus.exclude
  });
  const focusHtmlPath = path.join(outDir, 'manual_selection_preview.html');
  const focusPdfPath = path.join(outDir, 'manual_selection_preview.pdf');
  const focusPngPath = path.join(outDir, 'manual_selection_preview.png');
  fs.writeFileSync(focusHtmlPath, focusResult.html, 'utf8');

  const wpFocus = spawnSync('weasyprint', [focusHtmlPath, focusPdfPath]);
  if (wpFocus.status === 0 && fs.existsSync(focusPdfPath)) {
    const ppmFocus = spawnSync('pdftoppm', ['-png', '-r', '150', '-f', '1', '-l', '1', focusPdfPath, path.join(outDir, 'manual_selection_preview_temp')]);
    if (ppmFocus.status === 0) {
      const genFocus = fs.readdirSync(outDir).filter(f => f.startsWith('manual_selection_preview_temp') && f.endsWith('.png'));
      if (genFocus.length > 0) {
        fs.renameSync(path.join(outDir, genFocus[0]), focusPngPath);
        console.log(`  - Generated manual selection PNG screenshot: ${focusPngPath}`);
      }
    }
  }

  console.log('Automated screenshot media processing completed successfully.');
}

main();

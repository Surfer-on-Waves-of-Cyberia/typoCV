import { createEmptyProfile, updateBasics, updateProfileField, addItem, removeItem, updateItem, reorderItem } from "../core/editor.js";
import { assembleCv, assembleWithPreset } from "../core/assembly.js";
import { generatePreview, listSupportedTemplates } from "../core/preview.js";
import { exportCv } from "../core/export.js";

// In-memory application state
let appState = {
  profile: createEmptyProfile({ locale: "en" }),
  settings: {
    locale: "en",
    templateName: "swiss_grid",
    tags: [],
    include: [],
    exclude: [],
    preset: null
  }
};

// Fallback template HTML in case fetch fails
const fallbackTemplateHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>{{basics.fullName}} - CV</title><style>body{font-family:sans-serif;padding:40px;color:#333}h1{margin-bottom:5px}h3{border-bottom:1px solid #ccc;padding-bottom:5px;margin-top:20px}</style></head><body><h1>{{basics.fullName}}</h1><p><strong>{{basics.currentRole}}</strong> | {{basics.email}} | {{basics.phone}}</p><h3>Experience</h3>{{#each experience}}<div style="margin-bottom:15px"><strong>{{role}}</strong> at {{organization}} ({{date}})<ul>{{#each highlights}}<li>{{this}}</li>{{/each}}</ul></div>{{/each}}<h3>Education</h3>{{#each education}}<div style="margin-bottom:10px"><strong>{{degree}}</strong> - {{institution}} ({{date}})</div>{{/each}}<h3>Skills</h3><ul>{{#each skills}}<li><strong>{{name}}</strong>: {{level}}</li>{{/each}}</ul></body></html>`;

const templateHtmlCache = {};

async function loadTemplateHtml(templateName, locale) {
  const suffix = locale === "de" ? "_de" : "_en";
  const name = templateName.endsWith("_de") || templateName.endsWith("_en") ? templateName : `${templateName}${suffix}`;
  
  if (templateHtmlCache[name]) {
    return templateHtmlCache[name];
  }

  const templatePath = `/templates/${name}.html`;
  try {
    const response = await fetch(templatePath);
    if (!response.ok) {
      throw new Error(`Failed to fetch template ${name} from ${templatePath} (HTTP status: ${response.status})`);
    }
    const html = await response.text();
    templateHtmlCache[name] = html;
    return html;
  } catch (err) {
    console.warn(`Could not load template file for ${name} from ${templatePath}, using fallback template:`, err);
    return fallbackTemplateHtml;
  }
}

async function initApp() {
  setupEventListeners();
  
  const profileUrl = "/user/master_cv_en.json";
  try {
    const res = await fetch(profileUrl);
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    appState.profile = await res.json();
  } catch (err) {
    console.error(`Failed to load profile from ${profileUrl}:`, err);
    alert(`Failed to load profile from ${profileUrl} (HTTP status: ${err.message}). Please ensure master_cv_en.json exists or import a valid profile JSON.`);
  }

  setupPresetDropdown();
  renderAll();
}

function setupPresetDropdown() {
  const select = document.getElementById("presetSelect");
  if (!select) return;
  select.innerHTML = '<option value="">Custom / None</option>';
  if (appState.profile && appState.profile.presets) {
    for (const presetName of Object.keys(appState.profile.presets)) {
      const opt = document.createElement("option");
      opt.value = presetName;
      opt.textContent = presetName;
      select.appendChild(opt);
    }
  }
}

function setupEventListeners() {
  // Robust event delegation on #editorTabs for tab switching
  const editorTabs = document.getElementById("editorTabs");
  if (editorTabs) {
    editorTabs.addEventListener("click", (e) => {
      const tabTarget = e.target.closest(".tab");
      if (!tabTarget) return;

      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".section-view").forEach(s => s.classList.remove("active"));
      
      tabTarget.classList.add("active");
      const tabName = tabTarget.getAttribute("data-tab");
      const targetView = document.getElementById(`tab-${tabName}`);
      if (targetView) {
        targetView.classList.add("active");
      }
      console.log("Tab clicked and activated:", tabName);
    });
  } else {
    console.warn("editorTabs element not found during setupEventListeners");
  }

  // Basics inputs
  const bindInput = (id, path) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", (e) => {
        try {
          appState.profile = updateProfileField(appState.profile, path, e.target.value);
          renderPreview();
        } catch (err) { console.error(err); }
      });
    }
  };

  bindInput("basicsFullName", "basics.fullName");
  bindInput("basicsCurrentRole", "basics.currentRole");
  bindInput("basicsEmail", "basics.email");
  bindInput("basicsPhone", "basics.phone");

  // Settings changes
  const localeSelect = document.getElementById("localeSelect");
  if (localeSelect) {
    localeSelect.addEventListener("change", (e) => {
      appState.settings.locale = e.target.value;
      appState.profile = updateProfileField(appState.profile, "locale", e.target.value);
      renderAll();
    });
  }

  const templateSelect = document.getElementById("templateSelect");
  if (templateSelect) {
    templateSelect.addEventListener("change", (e) => {
      appState.settings.templateName = e.target.value;
      renderPreview();
    });
  }

  const presetSelect = document.getElementById("presetSelect");
  if (presetSelect) {
    presetSelect.addEventListener("change", (e) => {
      const presetName = e.target.value;
      appState.settings.preset = presetName;
      if (presetName && appState.profile.presets && appState.profile.presets[presetName]) {
        const preset = appState.profile.presets[presetName];
        if (preset.locale) appState.settings.locale = preset.locale;
        if (preset.tags) appState.settings.tags = preset.tags;
        if (preset.include) appState.settings.include = preset.include;
        if (preset.exclude) appState.settings.exclude = preset.exclude;
      }
      renderAll();
    });
  }

  // Add Item buttons
  const bindAddBtn = (id, section, defaultItem) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener("click", () => {
        const newId = `${section.slice(0, 3)}_${Date.now()}`;
        try {
          appState.profile = addItem(appState.profile, section, { id: newId, visible: true, ...defaultItem });
          renderEditorLists();
          renderPreview();
        } catch (err) { alert(err.message); }
      });
    }
  };

  bindAddBtn("addExperienceBtn", "experience", { role: "New Role", organization: "Org", date: "2026", highlights: ["Highlight"] });
  bindAddBtn("addEducationBtn", "education", { degree: "Degree", institution: "Institution", date: "2026" });
  bindAddBtn("addProjectBtn", "projects", { title: "Project Title", date: "2026", highlights: ["Highlight"] });
  bindAddBtn("addSkillBtn", "skills", { name: "New Skill", group: "General", level: "good" });

  // Filters apply button
  const applyFiltersBtn = document.getElementById("applyFiltersBtn");
  if (applyFiltersBtn) {
    applyFiltersBtn.addEventListener("click", () => {
      const tagsStr = document.getElementById("filterTagsInput")?.value || "";
      const includeStr = document.getElementById("filterIncludeInput")?.value || "";
      const excludeStr = document.getElementById("filterExcludeInput")?.value || "";

      appState.settings.tags = tagsStr.split(",").map(t => t.trim()).filter(Boolean);
      appState.settings.include = includeStr.split(",").map(id => id.trim()).filter(Boolean);
      appState.settings.exclude = excludeStr.split(",").map(id => id.trim()).filter(Boolean);

      renderPreview();
    });
  }

  // Export buttons
  const exportHtmlBtn = document.getElementById("exportHtmlBtn");
  if (exportHtmlBtn) {
    exportHtmlBtn.addEventListener("click", async () => {
      try {
        const templateHtml = await loadTemplateHtml(appState.settings.templateName, appState.settings.locale);
        const res = exportCv(appState.profile, {
          templateName: appState.settings.templateName,
          locale: appState.settings.locale,
          templateHtml,
          tags: appState.settings.tags,
          include: appState.settings.include,
          exclude: appState.settings.exclude
        });

        const blob = new Blob([res.html], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = res.artifacts.html.filename;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        alert(`Export failed: ${err.message}`);
      }
    });
  }

  const exportPdfBtn = document.getElementById("exportPdfBtn");
  if (exportPdfBtn) {
    exportPdfBtn.addEventListener("click", () => {
      alert("To generate local PDF, run: node scripts/render_bridge.js --template " + appState.settings.templateName + " --locale " + appState.settings.locale + " --pdf");
    });
  }
}

function renderAll() {
  if (!appState.profile) return;
  
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val || "";
  };

  setVal("basicsFullName", appState.profile.basics?.fullName);
  setVal("basicsCurrentRole", appState.profile.basics?.currentRole);
  setVal("basicsEmail", appState.profile.basics?.email);
  setVal("basicsPhone", appState.profile.basics?.phone);
  setVal("localeSelect", appState.profile.locale || "en");

  setVal("filterTagsInput", appState.settings.tags.join(", "));
  setVal("filterIncludeInput", appState.settings.include.join(", "));
  setVal("filterExcludeInput", appState.settings.exclude.join(", "));

  renderEditorLists();
  renderPreview();
}

function renderEditorLists() {
  renderSectionList("experience", "experienceList", item => `${item.role} @ ${item.organization} (${item.date || ''})`);
  renderSectionList("education", "educationList", item => `${item.degree} — ${item.institution}`);
  renderSectionList("projects", "projectList", item => `${item.title}`);
  renderSectionList("skills", "skillList", item => `${item.name} [${item.group || 'General'}]`);
}

function renderSectionList(sectionName, containerId, labelFn) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = "";

  const items = appState.profile[sectionName] || [];
  items.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "item-card";

    const header = document.createElement("div");
    header.className = "item-header";

    const title = document.createElement("div");
    title.className = "item-title";
    title.textContent = `${index + 1}. ${labelFn(item)}`;

    const actions = document.createElement("div");
    actions.className = "item-actions";

    const delBtn = document.createElement("button");
    delBtn.className = "danger";
    delBtn.textContent = "Del";
    delBtn.addEventListener("click", () => {
      try {
        appState.profile = removeItem(appState.profile, sectionName, item.id);
        renderEditorLists();
        renderPreview();
      } catch (err) { alert(err.message); }
    });

    const upBtn = document.createElement("button");
    upBtn.className = "secondary";
    upBtn.textContent = "↑";
    upBtn.addEventListener("click", () => {
      if (index > 0) {
        try {
          appState.profile = reorderItem(appState.profile, sectionName, item.id, index - 1);
          renderEditorLists();
          renderPreview();
        } catch (err) { alert(err.message); }
      }
    });

    const downBtn = document.createElement("button");
    downBtn.className = "secondary";
    downBtn.textContent = "↓";
    downBtn.addEventListener("click", () => {
      if (index < items.length - 1) {
        try {
          appState.profile = reorderItem(appState.profile, sectionName, item.id, index + 1);
          renderEditorLists();
          renderPreview();
        } catch (err) { alert(err.message); }
      }
    });

    actions.appendChild(upBtn);
    actions.appendChild(downBtn);
    actions.appendChild(delBtn);

    header.appendChild(title);
    header.appendChild(actions);
    card.appendChild(header);

    container.appendChild(card);
  });
}

async function renderPreview() {
  if (!appState.profile) return;
  try {
    const templateHtml = await loadTemplateHtml(appState.settings.templateName, appState.settings.locale);
    const previewResult = generatePreview(appState.profile, {
      templateName: appState.settings.templateName,
      locale: appState.settings.locale,
      templateHtml,
      tags: appState.settings.tags,
      include: appState.settings.include,
      exclude: appState.settings.exclude
    });

    const iframe = document.getElementById("previewIframe");
    if (iframe) {
      if (!iframe.contentWindow) {
        console.warn("previewIframe contentWindow is null, skipping render update");
        return;
      }
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      doc.open();
      doc.write(previewResult.html);
      doc.close();

      // Defensive check against recursive app embedding
      if (doc.querySelector && (doc.querySelector("#editorTabs") || doc.title.includes("Full CV Editor"))) {
        console.error("CRITICAL: Accidental application HTML detected inside preview iframe!");
      }
    }

    const badgeContainer = document.getElementById("qualityBadgeContainer");
    const qualityBanner = document.getElementById("qualityBanner");
    const quality = previewResult.quality;

    if (badgeContainer && quality) {
      if (quality.valid && quality.warnings.length === 0) {
        badgeContainer.innerHTML = `<span class="badge success">Quality OK</span>`;
        if (qualityBanner) {
          qualityBanner.className = "quality-banner";
          qualityBanner.innerHTML = `<strong>Quality Status:</strong> All checks passed successfully.`;
        }
      } else if (quality.valid) {
        badgeContainer.innerHTML = `<span class="badge warning">${quality.warnings.length} Warning(s)</span>`;
        if (qualityBanner) {
          qualityBanner.className = "quality-banner";
          qualityBanner.innerHTML = `<strong>Quality Warnings:</strong><br>` + quality.warnings.map(w => `• ${w}`).join("<br>");
        }
      } else {
        badgeContainer.innerHTML = `<span class="badge error">${quality.errors.length} Error(s)</span>`;
        if (qualityBanner) {
          qualityBanner.className = "quality-banner has-errors";
          qualityBanner.innerHTML = `<strong>Quality Errors:</strong><br>` + quality.errors.map(e => `• ${e}`).join("<br>");
        }
      }
    }
  } catch (err) {
    console.error("Failed to render preview:", err);
  }
}

initApp();

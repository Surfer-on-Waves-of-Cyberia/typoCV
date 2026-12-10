import { createEmptyProfile, updateBasics, updateProfileField, addItem, removeItem, updateItem, reorderItem } from "../core/editor.js";
import { assembleCv, assembleWithPreset } from "../core/assembly.js";
import { generatePreview, listSupportedTemplates } from "../core/preview.js";
import { exportCv } from "../core/export.js";

// In-memory application state
let appState = {
  profile: null,
  settings: {
    locale: "en",
    templateName: "swiss_grid",
    tags: [],
    include: [],
    exclude: [],
    preset: null
  }
};

// Template HTML cache loaded dynamically
const templateHtmlCache = {};

async function loadTemplateHtml(templateName, locale) {
  const suffix = locale === "de" ? "_de" : "_en";
  const name = templateName.endsWith("_de") || templateName.endsWith("_en") ? templateName : `${templateName}${suffix}`;
  
  if (templateHtmlCache[name]) {
    return templateHtmlCache[name];
  }

  try {
    const response = await fetch(`../templates/${name}.html`);
    if (!response.ok) {
      throw new Error(`Failed to fetch template ${name}`);
    }
    const html = await response.text();
    templateHtmlCache[name] = html;
    return html;
  } catch (err) {
    console.warn(`Could not load template file for ${name}, falling back to basic rendering:`, err);
    return "";
  }
}

async function initApp() {
  try {
    // Load default profile from ../user/master_cv_en.json or create empty
    const res = await fetch("../user/master_cv_en.json");
    if (res.ok) {
      appState.profile = await res.json();
    } else {
      appState.profile = createEmptyProfile({ locale: "en" });
    }
  } catch (err) {
    console.warn("Failed to load master_cv_en.json, creating empty profile:", err);
    appState.profile = createEmptyProfile({ locale: "en" });
  }

  setupPresetDropdown();
  setupEventListeners();
  renderAll();
}

function setupPresetDropdown() {
  const select = document.getElementById("presetSelect");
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
  // Tabs switching
  document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", (e) => {
      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".section-view").forEach(s => s.classList.remove("active"));
      
      const tabName = e.target.getAttribute("data-tab");
      e.target.classList.add("active");
      document.getElementById(`tab-${tabName}`).classList.add("active");
    });
  });

  // Basics inputs
  document.getElementById("basicsFullName").addEventListener("input", (e) => {
    try {
      appState.profile = updateProfileField(appState.profile, "basics.fullName", e.target.value);
      renderPreview();
    } catch (err) { console.error(err); }
  });

  document.getElementById("basicsCurrentRole").addEventListener("input", (e) => {
    try {
      appState.profile = updateProfileField(appState.profile, "basics.currentRole", e.target.value);
      renderPreview();
    } catch (err) { console.error(err); }
  });

  document.getElementById("basicsEmail").addEventListener("input", (e) => {
    try {
      appState.profile = updateProfileField(appState.profile, "basics.email", e.target.value);
      renderPreview();
    } catch (err) { console.error(err); }
  });

  document.getElementById("basicsPhone").addEventListener("input", (e) => {
    try {
      appState.profile = updateProfileField(appState.profile, "basics.phone", e.target.value);
      renderPreview();
    } catch (err) { console.error(err); }
  });

  // Settings changes
  document.getElementById("localeSelect").addEventListener("change", (e) => {
    appState.settings.locale = e.target.value;
    appState.profile = updateProfileField(appState.profile, "locale", e.target.value);
    renderAll();
  });

  document.getElementById("templateSelect").addEventListener("change", (e) => {
    appState.settings.templateName = e.target.value;
    renderPreview();
  });

  document.getElementById("presetSelect").addEventListener("change", (e) => {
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

  // Add Item buttons
  document.getElementById("addExperienceBtn").addEventListener("click", () => {
    const newId = `exp_${Date.now()}`;
    try {
      appState.profile = addItem(appState.profile, "experience", {
        id: newId,
        visible: true,
        role: "New Role",
        organization: "Organization",
        date: "2026",
        highlights: ["Highlight 1"]
      });
      renderEditorLists();
      renderPreview();
    } catch (err) { alert(err.message); }
  });

  document.getElementById("addEducationBtn").addEventListener("click", () => {
    const newId = `edu_${Date.now()}`;
    try {
      appState.profile = addItem(appState.profile, "education", {
        id: newId,
        visible: true,
        degree: "B.Sc.",
        institution: "University",
        date: "2026"
      });
      renderEditorLists();
      renderPreview();
    } catch (err) { alert(err.message); }
  });

  document.getElementById("addProjectBtn").addEventListener("click", () => {
    const newId = `proj_${Date.now()}`;
    try {
      appState.profile = addItem(appState.profile, "projects", {
        id: newId,
        visible: true,
        title: "New Project",
        date: "2026",
        highlights: ["Project highlight"]
      });
      renderEditorLists();
      renderPreview();
    } catch (err) { alert(err.message); }
  });

  document.getElementById("addSkillBtn").addEventListener("click", () => {
    const newId = `skill_${Date.now()}`;
    try {
      appState.profile = addItem(appState.profile, "skills", {
        id: newId,
        visible: true,
        name: "New Skill",
        group: "General",
        level: "good"
      });
      renderEditorLists();
      renderPreview();
    } catch (err) { alert(err.message); }
  });

  // Filters apply button
  document.getElementById("applyFiltersBtn").addEventListener("click", () => {
    const tagsStr = document.getElementById("filterTagsInput").value;
    const includeStr = document.getElementById("filterIncludeInput").value;
    const excludeStr = document.getElementById("filterExcludeInput").value;

    appState.settings.tags = tagsStr.split(",").map(t => t.trim()).filter(Boolean);
    appState.settings.include = includeStr.split(",").map(id => id.trim()).filter(Boolean);
    appState.settings.exclude = excludeStr.split(",").map(id => id.trim()).filter(Boolean);

    renderPreview();
  });

  // Export buttons
  document.getElementById("exportHtmlBtn").addEventListener("click", async () => {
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

  document.getElementById("exportPdfBtn").addEventListener("click", () => {
    alert("To generate local PDF, run: node scripts/render_bridge.js --template " + appState.settings.templateName + " --locale " + appState.settings.locale + " --pdf");
  });
}

function renderAll() {
  // Update form values from profile state
  if (!appState.profile) return;
  document.getElementById("basicsFullName").value = appState.profile.basics?.fullName || "";
  document.getElementById("basicsCurrentRole").value = appState.profile.basics?.currentRole || "";
  document.getElementById("basicsEmail").value = appState.profile.basics?.email || "";
  document.getElementById("basicsPhone").value = appState.profile.basics?.phone || "";
  document.getElementById("localeSelect").value = appState.profile.locale || "en";

  document.getElementById("filterTagsInput").value = appState.settings.tags.join(", ");
  document.getElementById("filterIncludeInput").value = appState.settings.include.join(", ");
  document.getElementById("filterExcludeInput").value = appState.settings.exclude.join(", ");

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

    // Update iframe
    const iframe = document.getElementById("previewIframe");
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open();
    doc.write(previewResult.html);
    doc.close();

    // Update quality status
    const badgeContainer = document.getElementById("qualityBadgeContainer");
    const qualityBanner = document.getElementById("qualityBanner");
    const quality = previewResult.quality;

    if (quality.valid && quality.warnings.length === 0) {
      badgeContainer.innerHTML = `<span class="badge success">Quality OK</span>`;
      qualityBanner.className = "quality-banner";
      qualityBanner.innerHTML = `<strong>Quality Status:</strong> All checks passed successfully.`;
    } else if (quality.valid) {
      badgeContainer.innerHTML = `<span class="badge warning">${quality.warnings.length} Warning(s)</span>`;
      qualityBanner.className = "quality-banner";
      qualityBanner.innerHTML = `<strong>Quality Warnings:</strong><br>` + quality.warnings.map(w => `• ${w}`).join("<br>");
    } else {
      badgeContainer.innerHTML = `<span class="badge error">${quality.errors.length} Error(s)</span>`;
      qualityBanner.className = "quality-banner has-errors";
      qualityBanner.innerHTML = `<strong>Quality Errors:</strong><br>` + quality.errors.map(e => `• ${e}`).join("<br>");
    }
  } catch (err) {
    console.error("Failed to render preview:", err);
  }
}

initApp();

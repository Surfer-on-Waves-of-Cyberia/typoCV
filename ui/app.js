import { createEmptyProfile, updateBasics, updateProfileField, addItem, removeItem, updateItem, reorderItem } from "../core/editor.js";
import { validateCv } from "../core/validate_cv.js";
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

  // Wire importJsonBtn + importJsonFile
  const importJsonBtn = document.getElementById("importJsonBtn");
  const importJsonFile = document.getElementById("importJsonFile");
  if (importJsonBtn && importJsonFile) {
    importJsonBtn.addEventListener("click", () => {
      importJsonFile.click();
    });
    importJsonFile.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target.result);
          const validation = validateCv(json);
          if (!validation.valid) {
            const errs = validation.errors.map(err => `${err.path}: ${err.message}`).join("; ");
            throw new Error(`Imported JSON schema validation failed: ${errs}`);
          }
          appState.profile = json;
          if (json.locale) appState.settings.locale = json.locale;
          setupPresetDropdown();
          renderAll();
          alert("CV JSON imported and validated successfully!");
        } catch (err) {
          alert(`Failed to import JSON: ${err.message}`);
        } finally {
          importJsonFile.value = "";
        }
      };
      reader.readAsText(file);
    });
  }

  // Wire exportJsonBtn
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  if (exportJsonBtn) {
    exportJsonBtn.addEventListener("click", () => {
      try {
        const jsonStr = JSON.stringify(appState.profile, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const filename = `${(appState.profile.basics?.fullName || "cv").toLowerCase().replace(/\s+/g, "_")}_profile.json`;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        alert(`Export JSON failed: ${err.message}`);
      }
    });
  }

  // Wire resetStorageBtn
  const resetStorageBtn = document.getElementById("resetStorageBtn");
  if (resetStorageBtn) {
    resetStorageBtn.addEventListener("click", async () => {
      if (confirm("Are you sure you want to reset the working profile to default?")) {
        try {
          const profileUrl = "/user/master_cv_en.json";
          const res = await fetch(profileUrl);
          if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
          appState.profile = await res.json();
          appState.settings.locale = appState.profile.locale || "en";
          appState.settings.tags = [];
          appState.settings.include = [];
          appState.settings.exclude = [];
          setupPresetDropdown();
          renderAll();
          alert("Profile reset successfully.");
        } catch (err) {
          appState.profile = createEmptyProfile({ locale: "en" });
          renderAll();
          alert("Profile reset to empty template (could not load master_cv_en.json).");
        }
      }
    });
  }

  // Wire saveJsonBtn (File System Access API handle with clean download fallback)
  let fileHandle = null;
  const saveJsonBtn = document.getElementById("saveJsonBtn");
  if (saveJsonBtn) {
    saveJsonBtn.addEventListener("click", async () => {
      const jsonStr = JSON.stringify(appState.profile, null, 2);
      try {
        if (window.showSaveFilePicker) {
          const opts = {
            suggestedName: `${(appState.profile.basics?.fullName || "cv").toLowerCase().replace(/\s+/g, "_")}_profile.json`,
            types: [{ description: "JSON Files", accept: { "application/json": [".json"] } }]
          };
          if (!fileHandle) {
            fileHandle = await window.showSaveFilePicker(opts);
          }
          const writable = await fileHandle.createWritable();
          await writable.write(jsonStr);
          await writable.close();
          alert("Profile saved successfully via File System Access API!");
          return;
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.warn("File System Access API write failed, falling back to download:", err);
        } else {
          return;
        }
      }

      // Fallback download
      try {
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(appState.profile.basics?.fullName || "cv").toLowerCase().replace(/\s+/g, "_")}_profile.json`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        alert(`Save JSON failed: ${err.message}`);
      }
    });
  }

  // Wire exportPdfBtn using project export/print capability
  const exportPdfBtn = document.getElementById("exportPdfBtn");
  if (exportPdfBtn) {
    exportPdfBtn.addEventListener("click", async () => {
      try {
        const templateHtml = await loadTemplateHtml(appState.settings.templateName, appState.settings.locale);
        const res = exportCv(appState.profile, {
          templateName: appState.settings.templateName,
          locale: appState.settings.locale,
          templateHtml,
          tags: appState.settings.tags,
          include: appState.settings.include,
          exclude: appState.settings.exclude,
          pdf: true
        });

        const iframe = document.getElementById("previewIframe");
        if (iframe && iframe.contentWindow) {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } else {
          const blob = new Blob([res.html], { type: "text/html;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const win = window.open(url, "_blank");
          if (win) {
            win.onload = () => { win.print(); };
          } else {
            alert("Please allow popups to print/export PDF.");
          }
        }
      } catch (err) {
        alert(`Export PDF failed: ${err.message}`);
      }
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
  renderFiltersLiveOverview();
  renderPreview();
}

function renderFiltersLiveOverview() {
  if (!appState.profile) return;

  // 1. Live overview of unique tags across profile items
  const tagsSet = new Set();
  const sections = ["experience", "education", "projects", "skills", "languages", "achievements"];
  sections.forEach(sec => {
    const items = appState.profile[sec];
    if (Array.isArray(items)) {
      items.forEach(item => {
        if (Array.isArray(item.tags)) {
          item.tags.forEach(t => {
            if (t) tagsSet.add(t);
          });
        }
      });
    }
  });

  const tagsOverviewEl = document.getElementById("liveTagsOverview");
  if (tagsOverviewEl) {
    tagsOverviewEl.innerHTML = "";
    if (tagsSet.size === 0) {
      tagsOverviewEl.innerHTML = `<span style="font-size:0.75rem; color:var(--text-muted);">No tags found in profile items.</span>`;
    } else {
      tagsSet.forEach(tag => {
        const btn = document.createElement("button");
        btn.className = "secondary";
        const isActive = appState.settings.tags.includes(tag);
        btn.style.cssText = isActive ? "background: var(--accent); color: #0f172a; font-weight: 600;" : "";
        btn.textContent = tag + (isActive ? " ✓" : "");
        btn.title = `Click to ${isActive ? 'remove' : 'add'} tag`;
        btn.addEventListener("click", () => {
          if (isActive) {
            appState.settings.tags = appState.settings.tags.filter(t => t !== tag);
          } else {
            appState.settings.tags = [...appState.settings.tags, tag];
          }
          const filterTagsInput = document.getElementById("filterTagsInput");
          if (filterTagsInput) filterTagsInput.value = appState.settings.tags.join(", ");
          renderFiltersLiveOverview();
          renderPreview();
        });
        tagsOverviewEl.appendChild(btn);
      });
    }
  }

  // 2. Live list of item IDs with section and short label + quick buttons for include/exclude
  const itemsListEl = document.getElementById("liveItemsList");
  if (itemsListEl) {
    itemsListEl.innerHTML = "";
    let totalItemsCount = 0;

    sections.forEach(sec => {
      const items = appState.profile[sec];
      if (Array.isArray(items)) {
        items.forEach(item => {
          if (!item.id) return;
          totalItemsCount++;
          const label = item.role || item.degree || item.title || item.name || item.id;
          
          const row = document.createElement("div");
          row.style.cssText = "display: flex; align-items: center; justify-content: space-between; background: var(--bg-color); border: 1px solid var(--border-color); padding: 6px 10px; border-radius: 4px; font-size: 0.75rem;";

          const info = document.createElement("div");
          info.style.cssText = "display: flex; gap: 8px; align-items: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;";
          info.innerHTML = `<span class="badge secondary" style="background:#334155; color:var(--text-main);">${sec}</span> <strong style="color:var(--accent);">${item.id}</strong> <span style="color:var(--text-muted);">(${label})</span>`;

          const btns = document.createElement("div");
          btns.style.cssText = "display: flex; gap: 4px; flex-shrink: 0;";

          const isIncluded = appState.settings.include.includes(item.id);
          const isExcluded = appState.settings.exclude.includes(item.id);

          const incBtn = document.createElement("button");
          incBtn.className = "secondary";
          incBtn.style.cssText = isIncluded ? "background: var(--success); color: #000; font-size: 0.7rem; padding: 2px 6px;" : "font-size: 0.7rem; padding: 2px 6px;";
          incBtn.textContent = isIncluded ? "Included ✓" : "+ Include";
          incBtn.addEventListener("click", () => {
            if (isIncluded) {
              appState.settings.include = appState.settings.include.filter(id => id !== item.id);
            } else {
              appState.settings.include = [...appState.settings.include, item.id];
              // Remove from exclude if present
              appState.settings.exclude = appState.settings.exclude.filter(id => id !== item.id);
            }
            const incInput = document.getElementById("filterIncludeInput");
            const excInput = document.getElementById("filterExcludeInput");
            if (incInput) incInput.value = appState.settings.include.join(", ");
            if (excInput) excInput.value = appState.settings.exclude.join(", ");
            renderFiltersLiveOverview();
            renderPreview();
          });

          const excBtn = document.createElement("button");
          excBtn.className = "secondary";
          excBtn.style.cssText = isExcluded ? "background: var(--danger); color: #fff; font-size: 0.7rem; padding: 2px 6px;" : "font-size: 0.7rem; padding: 2px 6px;";
          excBtn.textContent = isExcluded ? "Excluded ✕" : "+ Exclude";
          excBtn.addEventListener("click", () => {
            if (isExcluded) {
              appState.settings.exclude = appState.settings.exclude.filter(id => id !== item.id);
            } else {
              appState.settings.exclude = [...appState.settings.exclude, item.id];
              // Remove from include if present
              appState.settings.include = appState.settings.include.filter(id => id !== item.id);
            }
            const incInput = document.getElementById("filterIncludeInput");
            const excInput = document.getElementById("filterExcludeInput");
            if (incInput) incInput.value = appState.settings.include.join(", ");
            if (excInput) excInput.value = appState.settings.exclude.join(", ");
            renderFiltersLiveOverview();
            renderPreview();
          });

          btns.appendChild(incBtn);
          btns.appendChild(excBtn);
          row.appendChild(info);
          row.appendChild(btns);
          itemsListEl.appendChild(row);
        });
      }
    });

    if (totalItemsCount === 0) {
      itemsListEl.innerHTML = `<span style="font-size:0.75rem; color:var(--text-muted);">No items with IDs found in profile sections.</span>`;
    }
  }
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

    const editBtn = document.createElement("button");
    editBtn.className = "secondary";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => {
      openEditModal(sectionName, item);
    });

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

    actions.appendChild(editBtn);
    actions.appendChild(upBtn);
    actions.appendChild(downBtn);
    actions.appendChild(delBtn);

    header.appendChild(title);
    header.appendChild(actions);
    card.appendChild(header);

    container.appendChild(card);
  });
}

function openEditModal(sectionName, item) {
  let fieldsHtml = "";
  if (sectionName === "experience") {
    fieldsHtml = `
      <div class="form-group"><label>Role</label><input type="text" id="modalFieldRole" value="${item.role || ""}"></div>
      <div class="form-group"><label>Organization</label><input type="text" id="modalFieldOrg" value="${item.organization || ""}"></div>
      <div class="form-group"><label>Date</label><input type="text" id="modalFieldDate" value="${item.date || ""}"></div>
      <div class="form-group"><label>Location</label><input type="text" id="modalFieldLocation" value="${item.location || ""}"></div>
      <div class="form-group full"><label>Highlights (one per line)</label><textarea id="modalFieldHighlights">${(item.highlights || []).join("\n")}</textarea></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}"></div>
    `;
  } else if (sectionName === "education") {
    fieldsHtml = `
      <div class="form-group"><label>Degree</label><input type="text" id="modalFieldDegree" value="${item.degree || ""}"></div>
      <div class="form-group"><label>Institution</label><input type="text" id="modalFieldInstitution" value="${item.institution || ""}"></div>
      <div class="form-group"><label>Date</label><input type="text" id="modalFieldDate" value="${item.date || ""}"></div>
      <div class="form-group"><label>Location</label><input type="text" id="modalFieldLocation" value="${item.location || ""}"></div>
      <div class="form-group full"><label>Highlights (one per line)</label><textarea id="modalFieldHighlights">${(item.highlights || []).join("\n")}</textarea></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}"></div>
    `;
  } else if (sectionName === "projects") {
    fieldsHtml = `
      <div class="form-group"><label>Title</label><input type="text" id="modalFieldTitle" value="${item.title || ""}"></div>
      <div class="form-group"><label>Role</label><input type="text" id="modalFieldRole" value="${item.role || ""}"></div>
      <div class="form-group"><label>Date</label><input type="text" id="modalFieldDate" value="${item.date || ""}"></div>
      <div class="form-group"><label>URL</label><input type="text" id="modalFieldUrl" value="${item.url || ""}"></div>
      <div class="form-group full"><label>Highlights (one per line)</label><textarea id="modalFieldHighlights">${(item.highlights || []).join("\n")}</textarea></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}"></div>
    `;
  } else if (sectionName === "skills") {
    fieldsHtml = `
      <div class="form-group"><label>Name</label><input type="text" id="modalFieldName" value="${item.name || ""}"></div>
      <div class="form-group"><label>Group</label><input type="text" id="modalFieldGroup" value="${item.group || ""}"></div>
      <div class="form-group"><label>Level</label><input type="text" id="modalFieldLevel" value="${item.level || ""}"></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}"></div>
    `;
  }

  let modalOverlay = document.getElementById("editModalOverlay");
  if (!modalOverlay) {
    modalOverlay = document.createElement("div");
    modalOverlay.id = "editModalOverlay";
    modalOverlay.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:9999;";
    document.body.appendChild(modalOverlay);
  }

  modalOverlay.innerHTML = `
    <div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;padding:20px;width:500px;max-width:90%;max-height:90vh;overflow-y:auto;color:var(--text-main);">
      <h3 style="margin-bottom:15px;color:var(--accent);">Edit ${sectionName.slice(0, -1)} (${item.id})</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${fieldsHtml}
      </div>
      <div style="margin-top:20px;display:flex;justify-content:flex-end;gap:10px;">
        <button id="modalCancelBtn" class="secondary">Cancel</button>
        <button id="modalSaveBtn">Save Changes</button>
      </div>
    </div>
  `;

  document.getElementById("modalCancelBtn").addEventListener("click", () => {
    modalOverlay.remove();
  });

  document.getElementById("modalSaveBtn").addEventListener("click", () => {
    let updates = {};
    const parseHighlights = id => {
      const val = document.getElementById(id)?.value;
      return val ? val.split("\n").map(s => s.trim()).filter(Boolean) : [];
    };
    const parseTags = id => {
      const val = document.getElementById(id)?.value;
      return val ? val.split(",").map(s => s.trim()).filter(Boolean) : [];
    };

    if (sectionName === "experience") {
      updates = {
        role: document.getElementById("modalFieldRole")?.value,
        organization: document.getElementById("modalFieldOrg")?.value,
        date: document.getElementById("modalFieldDate")?.value,
        location: document.getElementById("modalFieldLocation")?.value,
        highlights: parseHighlights("modalFieldHighlights"),
        tags: parseTags("modalFieldTags")
      };
    } else if (sectionName === "education") {
      updates = {
        degree: document.getElementById("modalFieldDegree")?.value,
        institution: document.getElementById("modalFieldInstitution")?.value,
        date: document.getElementById("modalFieldDate")?.value,
        location: document.getElementById("modalFieldLocation")?.value,
        highlights: parseHighlights("modalFieldHighlights"),
        tags: parseTags("modalFieldTags")
      };
    } else if (sectionName === "projects") {
      updates = {
        title: document.getElementById("modalFieldTitle")?.value,
        role: document.getElementById("modalFieldRole")?.value,
        date: document.getElementById("modalFieldDate")?.value,
        url: document.getElementById("modalFieldUrl")?.value,
        highlights: parseHighlights("modalFieldHighlights"),
        tags: parseTags("modalFieldTags")
      };
    } else if (sectionName === "skills") {
      updates = {
        name: document.getElementById("modalFieldName")?.value,
        group: document.getElementById("modalFieldGroup")?.value,
        level: document.getElementById("modalFieldLevel")?.value,
        tags: parseTags("modalFieldTags")
      };
    }

    try {
      appState.profile = updateItem(appState.profile, sectionName, item.id, updates);
      modalOverlay.remove();
      renderEditorLists();
      renderPreview();
    } catch (err) {
      alert(`Validation error: ${err.message}`);
    }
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

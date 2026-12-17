import { createEmptyProfile, updateBasics, updateProfileField, addItem, removeItem, updateItem, reorderItem, getProfileSuggestions } from "../core/editor.js";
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

  if (window.electronAPI) {
    const result = await electronAPI.readProfile();
    if (result.ok) {
      appState.profile = result.data;
      if (appState.profile.locale) {
        appState.settings.locale = appState.profile.locale;
      }
    } else {
      console.warn(`Could not load profile via Electron IPC: ${result.error}`);
      alert(`Failed to load profile: ${result.error}`);
      appState.profile = createEmptyProfile({ locale: appState.settings.locale || "en" });
    }
  } else {
    const profileUrl = "/user/cv.json";
    try {
      const res = await fetch(profileUrl);
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      appState.profile = await res.json();
      if (appState.profile.locale) {
        appState.settings.locale = appState.profile.locale;
      }
    } catch (err) {
      console.warn(`No profile found at ${profileUrl}, starting with an empty profile:`, err);
      appState.profile = createEmptyProfile({ locale: appState.settings.locale || "en" });
    }
  }

  setupPresetDropdown();
  renderAll();
}

// Helper to trigger automatic saving of the profile when mutated
async function autoSaveProfile() {
  if (!appState.profile) return;
  if (window.electronAPI && typeof electronAPI.writeProfile === "function") {
    try {
      await electronAPI.writeProfile("user/cv.json", appState.profile);
    } catch (err) {
      console.warn("Auto-save profile failed:", err);
    }
  }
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

  // Address inputs (basics.address.*): clearing a field removes that key,
  // since the schema requires minLength 1 for any present address field.
  const bindAddressInput = (id, field) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", (e) => {
      try {
        setBasicsAddressField(field, e.target.value);
        renderPreview();
      } catch (err) { console.error(err); }
    });
    el.addEventListener("change", (e) => {
      try {
        setBasicsAddressField(field, e.target.value);
        renderPreview();
      } catch (err) {
        alert(`Address validation failed: ${err.message}`);
        renderAll();
      }
    });
  };

  bindAddressInput("basicsStreet", "street");
  bindAddressInput("basicsPostalCode", "postalCode");
  bindAddressInput("basicsCity", "city");
  bindAddressInput("basicsRegion", "region");
  bindAddressInput("basicsCountry", "country");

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
      btn.addEventListener("click", async () => {
        const newId = `${section.slice(0, 3)}_${Date.now()}`;
        try {
          appState.profile = addItem(appState.profile, section, { id: newId, visible: true, ...defaultItem });
          renderEditorLists();
          renderFiltersLiveOverview();
          renderPreview();
          await autoSaveProfile();
        } catch (err) { alert(err.message); }
      });
    }
  };

  bindAddBtn("addExperienceBtn", "experience", { role: "New Role", organization: "Org", date: "2026", highlights: ["Highlight"] });
  bindAddBtn("addEducationBtn", "education", { degree: "Degree", institution: "Institution", date: "2026" });
  bindAddBtn("addProjectBtn", "projects", { title: "Project Title", date: "2026", highlights: ["Highlight"] });
  bindAddBtn("addSkillBtn", "skills", { name: "New Skill", group: "General", level: "good" });

  // Add Link button (basics.links: [{ label, url }])
  const addLinkBtn = document.getElementById("addLinkBtn");
  if (addLinkBtn) {
    addLinkBtn.addEventListener("click", () => {
      const currentLinks = Array.isArray(appState.profile.basics?.links)
        ? appState.profile.basics.links.map(link => ({ label: link.label, url: link.url }))
        : [];
      currentLinks.push({ label: "New Link", url: "https://example.com" });
      try {
        setBasicsLinks(currentLinks);
        renderLinksEditor();
        renderPreview();
        const urlInputs = document.querySelectorAll("[data-link-url]");
        const lastUrlInput = urlInputs[urlInputs.length - 1];
        if (lastUrlInput) {
          lastUrlInput.focus();
          lastUrlInput.select();
        }
      } catch (err) { alert(err.message); }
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

        if (res.quality && res.quality.warnings && res.quality.warnings.length > 0) {
          console.warn(`Export quality warnings: ${res.quality.warnings.join("; ")}`);
        }

        // Desktop (Electron): save via native dialog + IPC write in main.
        // Cancel is a no-op; failures throw and keep the profile untouched.
        if (window.electronAPI && typeof electronAPI.exportHtml === "function") {
          const result = await electronAPI.exportHtml(res.html, res.artifacts.html.filename);
          if (result && result.cancelled) {
            return;
          }
          if (!result || !result.ok) {
            throw new Error(((result && result.error) || "HTML export failed in the desktop app.").replace(/^HTML export failed:\s*/, ""));
          }
          alert(`HTML exported successfully: ${result.path}`);
          return;
        }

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

  // Wire importJsonBtn + importJsonFile (Electron IPC + fallback)
  const importJsonBtn = document.getElementById("importJsonBtn");
  const importJsonFile = document.getElementById("importJsonFile");
  if (importJsonBtn && importJsonFile) {
    importJsonBtn.addEventListener("click", async () => {
      if (window.electronAPI) {
        const result = await electronAPI.openProfileDialog();
        if (result.ok && !result.cancelled) {
          const readResult = await electronAPI.readProfile(result.path);
          if (readResult.ok) {
            appState.profile = readResult.data;
            if (readResult.data.locale) appState.settings.locale = readResult.data.locale;
            setupPresetDropdown();
            renderAll();
            alert("CV JSON imported and validated successfully!");
          } else {
            alert(`Failed to import profile: ${readResult.error}`);
          }
        }
        return;
      }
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

  // Wire resetStorageBtn
  const resetStorageBtn = document.getElementById("resetStorageBtn");
  if (resetStorageBtn) {
    resetStorageBtn.addEventListener("click", async () => {
      if (confirm("Are you sure you want to reset the working profile to default?")) {
        try {
          const profileUrl = "/user/cv.json";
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
          appState.settings.tags = [];
          appState.settings.include = [];
          appState.settings.exclude = [];
          setupPresetDropdown();
          renderAll();
          alert("Profile reset to empty template (could not load cv.json).");
        }
      }
    });
  }

  // Wire saveJsonBtn (Electron IPC + download fallback)
  let fileHandle = null;
  const saveJsonBtn = document.getElementById("saveJsonBtn");
  if (saveJsonBtn) {
    saveJsonBtn.addEventListener("click", async () => {
      const jsonStr = JSON.stringify(appState.profile, null, 2);
      if (window.electronAPI) {
        const result = await electronAPI.saveProfileDialog(
          `${(appState.profile.basics?.fullName || "cv").toLowerCase().replace(/\s+/g, "_")}_profile.json`
        );
        if (result.cancelled) {
          return; // user cancelled, keep current profile untouched
        }
        if (!result.ok) {
          alert(`Failed to save profile: ${result.error || "save dialog failed."}`);
          return;
        }
        if (result.ok) {
          // Write the current profile to the chosen path via IPC, then
          // read it back to validate it and reload the profile.
          const writeResult = await electronAPI.writeProfile(result.path, appState.profile);
          if (!writeResult.ok) {
            alert(`Failed to save profile: ${writeResult.error}`);
            return;
          }
          const readResult = await electronAPI.readProfile(result.path);
          if (readResult.ok) {
            appState.profile = readResult.data;
            setupPresetDropdown();
            renderAll();
            alert("Profile saved successfully.");
          } else {
            console.error("Saved profile could not be read back:", readResult.error);
            alert(`Profile saved but could not be read back: ${readResult.error}`);
          }
        }
        return;
      }

      // Fallback: File System Access API
      if (window.showSaveFilePicker) {
        const opts = {
          suggestedName: `${(appState.profile.basics?.fullName || "cv").toLowerCase().replace(/\s+/g, "_")}_profile.json`,
          types: [{ description: "JSON Files", accept: { "application/json": [".json"] } }]
        };
        try {
          if (!fileHandle) {
            fileHandle = await window.showSaveFilePicker(opts);
          }
          const writable = await fileHandle.createWritable();
          await writable.write(jsonStr);
          await writable.close();
          alert("Profile saved successfully via File System Access API!");
          return;
        } catch (err) {
          if (err.name !== "AbortError") {
            console.warn("File System Access API write failed, falling back to download:", err);
          } else {
            return;
          }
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

  // Wire exportPdfBtn: desktop uses IPC printToPDF in main; browser keeps
  // the concise notice explaining weasyprint / render bridge.
  const exportPdfBtn = document.getElementById("exportPdfBtn");
  if (exportPdfBtn) {
    exportPdfBtn.addEventListener("click", async () => {
      if (window.electronAPI && typeof electronAPI.exportPdf === "function") {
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

          if (res.quality && res.quality.warnings && res.quality.warnings.length > 0) {
            console.warn(`Export quality warnings: ${res.quality.warnings.join("; ")}`);
          }

          const result = await electronAPI.exportPdf(res.html, res.artifacts.pdf.filename);
          if (result && result.cancelled) {
            return; // user cancelled, keep current profile/preview untouched
          }
          if (!result || !result.ok) {
            throw new Error((result && result.error) || "PDF export failed in the desktop app.");
          }
          alert(`PDF exported successfully: ${result.path}`);
        } catch (err) {
          alert(err.message.startsWith("PDF export failed") ? err.message : `PDF export failed: ${err.message}`);
        }
        return;
      }
      alert(`PDF rendering via weasyprint is available via the CLI/render bridge with --pdf:\n\nnode scripts/render_bridge.js --template ${appState.settings.templateName} --locale ${appState.settings.locale} --pdf`);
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
  setVal("basicsStreet", appState.profile.basics?.address?.street);
  setVal("basicsPostalCode", appState.profile.basics?.address?.postalCode);
  setVal("basicsCity", appState.profile.basics?.address?.city);
  setVal("basicsRegion", appState.profile.basics?.address?.region);
  setVal("basicsCountry", appState.profile.basics?.address?.country);
  setVal("localeSelect", appState.profile.locale || "en");

  renderLinksEditor();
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
          const mainText = item.role || item.degree || item.title || item.name || item.id;
          const subText = item.organization || item.institution || item.group || item.date || "";
          
          const row = document.createElement("div");
          row.style.cssText = "display: flex; align-items: center; justify-content: space-between; background: var(--bg-color); border: 1px solid var(--border-color); padding: 6px 10px; border-radius: 4px; font-size: 0.75rem;";

          const info = document.createElement("div");
          info.style.cssText = "display: flex; gap: 8px; align-items: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;";
          info.innerHTML = `<span class="badge secondary" style="background:#334155; color:var(--text-main);">${sec}</span> <strong style="color:var(--text-main);">${mainText}</strong> <span style="color:var(--text-muted);">${subText ? `(${subText})` : ''}</span>`;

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

function setBasicsAddressField(field, rawValue) {
  const value = String(rawValue ?? "").trim();
  const address = { ...(appState.profile.basics?.address || {}) };
  if (value) {
    address[field] = value;
  } else {
    delete address[field];
  }
  const basics = { ...(appState.profile.basics || {}) };
  if (Object.keys(address).length === 0) {
    delete basics.address;
  } else {
    basics.address = address;
  }
  const candidate = { ...appState.profile, basics };
  const validation = validateCv(candidate);
  if (!validation.valid) {
    const errorDetails = validation.errors.map(e => `${e.path}: ${e.message}`).join("; ");
    throw new Error(`Schema validation failed: ${errorDetails}`);
  }
  appState.profile = candidate;
}

function setBasicsLinks(links) {
  const cleaned = (Array.isArray(links) ? links : []).map(link => ({
    label: String(link.label || "").trim(),
    url: String(link.url || "").trim()
  }));
  if (cleaned.length === 0) {
    // Schema requires minItems: 1 when `links` is present, so omit the key entirely.
    const basics = { ...(appState.profile.basics || {}) };
    delete basics.links;
    appState.profile = { ...appState.profile, basics };
    return;
  }
  appState.profile = updateBasics(appState.profile, { links: cleaned });
}

function renderLinksEditor() {
  const container = document.getElementById("linksEditorContainer");
  if (!container || !appState.profile) return;
  container.innerHTML = "";

  const links = Array.isArray(appState.profile.basics?.links) ? appState.profile.basics.links : [];
  if (links.length === 0) {
    const empty = document.createElement("p");
    empty.style.cssText = "font-size: 0.8rem; color: var(--text-muted); margin-bottom: 8px;";
    empty.textContent = "No links yet. Use \u201C+ Add Link\u201D to add one (e.g. GitHub, LinkedIn, Video).";
    container.appendChild(empty);
    return;
  }

  links.forEach((link, index) => {
    const card = document.createElement("div");
    card.className = "item-card";

    const header = document.createElement("div");
    header.className = "item-header";

    const title = document.createElement("div");
    title.className = "item-title";
    title.textContent = `Link ${index + 1}: ${link.label || link.url || ""}`;

    const delBtn = document.createElement("button");
    delBtn.className = "danger";
    delBtn.textContent = "Del";
    delBtn.title = "Delete link";
    delBtn.addEventListener("click", () => {
      const currentLinks = (appState.profile.basics?.links || []).map(l => ({ label: l.label, url: l.url }));
      currentLinks.splice(index, 1);
      try {
        setBasicsLinks(currentLinks);
        renderLinksEditor();
        renderPreview();
      } catch (err) { alert(err.message); }
    });

    const actions = document.createElement("div");
    actions.className = "item-actions";
    actions.appendChild(delBtn);
    header.appendChild(title);
    header.appendChild(actions);
    card.appendChild(header);

    const row = document.createElement("div");
    row.className = "form-row";

    const labelGroup = document.createElement("div");
    labelGroup.className = "form-group";
    const labelLabel = document.createElement("label");
    labelLabel.textContent = "Label";
    const labelInput = document.createElement("input");
    labelInput.type = "text";
    labelInput.value = link.label || "";
    labelInput.placeholder = "e.g. GitHub";
    labelInput.setAttribute("list", "linkLabelSuggestions");
    labelInput.setAttribute("data-link-label", String(index));
    labelGroup.appendChild(labelLabel);
    labelGroup.appendChild(labelInput);

    const urlGroup = document.createElement("div");
    urlGroup.className = "form-group";
    const urlLabel = document.createElement("label");
    urlLabel.textContent = "URL";
    const urlInput = document.createElement("input");
    urlInput.type = "text";
    urlInput.value = link.url || "";
    urlInput.placeholder = "https://…";
    urlInput.setAttribute("data-link-url", String(index));
    urlGroup.appendChild(urlLabel);
    urlGroup.appendChild(urlInput);

    row.appendChild(labelGroup);
    row.appendChild(urlGroup);
    card.appendChild(row);

    const commitLink = (revertOnError) => {
      const currentLinks = (appState.profile.basics?.links || []).map(l => ({ label: l.label, url: l.url }));
      if (!currentLinks[index]) return;
      currentLinks[index] = { label: labelInput.value.trim(), url: urlInput.value.trim() };
      if (!currentLinks[index].label || !currentLinks[index].url) {
        if (revertOnError) renderLinksEditor();
        return;
      }
      try {
        setBasicsLinks(currentLinks);
        title.textContent = `Link ${index + 1}: ${currentLinks[index].label}`;
        renderPreview();
      } catch (err) {
        console.error(err);
        if (revertOnError) {
          alert(`Link label and URL are required: ${err.message}`);
          renderLinksEditor();
        }
      }
    };

    labelInput.addEventListener("input", () => commitLink(false));
    urlInput.addEventListener("input", () => commitLink(false));
    labelInput.addEventListener("change", () => commitLink(true));
    urlInput.addEventListener("change", () => commitLink(true));

    container.appendChild(card);
  });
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
        renderFiltersLiveOverview();
        renderPreview();
        autoSaveProfile();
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
  const suggestions = getProfileSuggestions(appState.profile);
  const tagOptionsHtml = suggestions.tags.map(t => `<option value="${t}">`).join("");
  const locationOptionsHtml = suggestions.locations.map(l => `<option value="${l}">`).join("");

  const tagDatalistHtml = `<datalist id="existingTagsList">${tagOptionsHtml}</datalist>`;
  const locationDatalistHtml = `<datalist id="existingLocationsList">${locationOptionsHtml}</datalist>`;

  let fieldsHtml = "";
  if (sectionName === "experience") {
    fieldsHtml = `
      <div class="form-group"><label>Role</label><input type="text" id="modalFieldRole" value="${item.role || ""}"></div>
      <div class="form-group"><label>Organization</label><input type="text" id="modalFieldOrg" value="${item.organization || ""}"></div>
      <div class="form-group"><label>Date</label><input type="text" id="modalFieldDate" value="${item.date || ""}"></div>
      <div class="form-group"><label>Location</label><input type="text" id="modalFieldLocation" value="${item.location || ""}" list="existingLocationsList"></div>
      <div class="form-group full"><label>Highlights (one per line)</label><textarea id="modalFieldHighlights">${(item.highlights || []).join("\n")}</textarea></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}" list="existingTagsList"></div>
    `;
  } else if (sectionName === "education") {
    fieldsHtml = `
      <div class="form-group"><label>Degree</label><input type="text" id="modalFieldDegree" value="${item.degree || ""}"></div>
      <div class="form-group"><label>Institution</label><input type="text" id="modalFieldInstitution" value="${item.institution || ""}"></div>
      <div class="form-group"><label>Date</label><input type="text" id="modalFieldDate" value="${item.date || ""}"></div>
      <div class="form-group"><label>Location</label><input type="text" id="modalFieldLocation" value="${item.location || ""}" list="existingLocationsList"></div>
      <div class="form-group full"><label>Highlights (one per line)</label><textarea id="modalFieldHighlights">${(item.highlights || []).join("\n")}</textarea></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}" list="existingTagsList"></div>
    `;
  } else if (sectionName === "projects") {
    fieldsHtml = `
      <div class="form-group"><label>Title</label><input type="text" id="modalFieldTitle" value="${item.title || ""}"></div>
      <div class="form-group"><label>Role</label><input type="text" id="modalFieldRole" value="${item.role || ""}"></div>
      <div class="form-group"><label>Date</label><input type="text" id="modalFieldDate" value="${item.date || ""}"></div>
      <div class="form-group"><label>URL</label><input type="text" id="modalFieldUrl" value="${item.url || ""}"></div>
      <div class="form-group full"><label>Highlights (one per line)</label><textarea id="modalFieldHighlights">${(item.highlights || []).join("\n")}</textarea></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}" list="existingTagsList"></div>
    `;
  } else if (sectionName === "skills") {
    fieldsHtml = `
      <div class="form-group"><label>Name</label><input type="text" id="modalFieldName" value="${item.name || ""}"></div>
      <div class="form-group"><label>Group</label><input type="text" id="modalFieldGroup" value="${item.group || ""}"></div>
      <div class="form-group"><label>Level</label><input type="text" id="modalFieldLevel" value="${item.level || ""}"></div>
      <div class="form-group"><label>Tags (comma-separated)</label><input type="text" id="modalFieldTags" value="${(item.tags || []).join(", ")}" list="existingTagsList"></div>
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
      ${tagDatalistHtml}
      ${locationDatalistHtml}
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
      renderFiltersLiveOverview();
      renderPreview();
      autoSaveProfile();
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
      // Use srcdoc instead of document.write(): writing into a bare iframe
      // inherits the parent page's local-file origin (e.g. when opened from
      // disk) and triggers a security error. srcdoc renders the
      // template as an inline document with no local-file navigation.
      iframe.srcdoc = previewResult.html;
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

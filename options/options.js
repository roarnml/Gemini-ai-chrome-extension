document.addEventListener("DOMContentLoaded", async () => {
  // ---------- Tab Navigation ----------
  const tabs = document.querySelectorAll(".tabs button");
  const sections = document.querySelectorAll(".tab");

  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      sections.forEach((s) => s.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");
    }),
  );

  // ---------- Default Settings ----------
  const defaults = {
    geminiKey: "",
    openaiKey: "",
    model: "summarizer",
    offlineMode: false,
    summaryLength: "medium",
    tone: "neutral",
    language: "en",
    darkMode: false,
    dyslexiaMode: false,
    enableSidebar: true,
    autoSave: true,
  };

  const inputs = {};
  Object.keys(defaults).forEach((key) => {
    const el = document.getElementById(key);
    if (el) inputs[key] = el;
  });

  // ---------- Toast Notification ----------
  const showToast = (message, type = "success") => {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.className = `toast show ${type === "error" ? "error" : ""}`;
    setTimeout(() => toast.classList.remove("show"), 2000);
  };

  // ---------- Load Saved Settings ----------
  const saved = await chrome.storage.sync.get(defaults);
  for (const key in saved) {
    const el = inputs[key];
    if (!el) continue;
    if (el.type === "checkbox") el.checked = saved[key];
    else el.value = saved[key];
  }

  // ---------- Save Function ----------
  const saveGroup = async (fields) => {
    const data = {};
    fields.forEach((f) => {
      const el = inputs[f];
      if (!el) return;
      data[f] = el.type === "checkbox" ? el.checked : el.value;
    });
    await chrome.storage.sync.set(data);
    showToast("Settings saved!");
  };

  // ---------- Button Handlers ----------
  document.getElementById("saveAI").onclick = () =>
    saveGroup(["geminiKey", "openaiKey", "model", "offlineMode"]);

  document.getElementById("saveStudy").onclick = () =>
    saveGroup(["summaryLength", "tone", "language"]);

  document.getElementById("saveInterface").onclick = () =>
    saveGroup(["darkMode", "dyslexiaMode", "enableSidebar"]);

  // ---------- Export Notes ----------
  document.getElementById("exportNotes").onclick = async () => {
    const { notes = [] } = await chrome.storage.local.get("notes");
    const blob = new Blob([JSON.stringify(notes, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "research_notes.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // ---------- Import Notes ----------
  document.getElementById("importNotes").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result);
        if (Array.isArray(data)) {
          await chrome.storage.local.set({ notes: data });
          showToast("Notes imported successfully!");
        } else throw new Error("Invalid format");
      } catch {
        showToast("Import failed!", "error");
      }
    };
    reader.readAsText(file);
  });
});

(() => {
  const STORAGE_KEY = "markdownNotesApp:v1";
  const SAVE_DEBOUNCE_MS = 600;

  const dateFormatter = new Intl.DateTimeFormat([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const elements = {
    notesList: document.getElementById("notesList"),
    notesEmptyState: document.getElementById("notesEmptyState"),
    newNoteBtn: document.getElementById("newNoteBtn"),
    searchInput: document.getElementById("searchInput"),
    textarea: document.getElementById("noteContent"),
    preview: document.getElementById("previewContent"),
    activeTitle: document.getElementById("activeTitle"),
    renameBtn: document.getElementById("renameBtn"),
    deleteBtn: document.getElementById("deleteBtn"),
    importBtn: document.getElementById("importBtn"),
    exportBtn: document.getElementById("exportBtn"),
    importInput: document.getElementById("importInput"),
    toast: document.getElementById("toast"),
    renameModal: document.getElementById("renameModal"),
    renameInput: document.getElementById("renameInput"),
    cancelRenameBtn: document.getElementById("cancelRenameBtn"),
    confirmRenameBtn: document.getElementById("confirmRenameBtn")
  };

  let notes = [];
  let activeId = null;
  let searchQuery = "";
  let autosaveTimer = null;
  let toastTimer = null;

  init();

  function init() {
    notes = loadNotes();
    const sortedNotes = getSortedNotes();
    activeId = sortedNotes[0]?.id ?? null;
    bindEvents();
    renderNotesList();
    syncEditorWithSelection();
  }

  function bindEvents() {
    elements.newNoteBtn.addEventListener("click", createNote);
    elements.notesList.addEventListener("click", (event) => {
      const item = event.target.closest("[data-note-id]");
      if (!item) return;
      setActiveNote(item.dataset.noteId);
    });

    elements.searchInput.addEventListener("input", (event) => {
      searchQuery = event.target.value;
      renderNotesList();
    });

    elements.textarea.addEventListener("input", handleEditorInput);

    window.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        handleManualSave();
      }
      if (event.key === "Escape" && !isModalHidden()) {
        closeRenameModal();
      }
    });

    elements.renameBtn.addEventListener("click", openRenameModal);
    elements.cancelRenameBtn.addEventListener("click", closeRenameModal);
    elements.confirmRenameBtn.addEventListener("click", confirmRename);
    elements.renameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        confirmRename();
      }
    });
    elements.renameModal.addEventListener("click", (event) => {
      if (event.target === elements.renameModal) {
        closeRenameModal();
      }
    });

    elements.deleteBtn.addEventListener("click", handleDelete);

    elements.exportBtn.addEventListener("click", exportNotes);
    elements.importBtn.addEventListener("click", () => elements.importInput.click());
    elements.importInput.addEventListener("change", handleImport);

    window.addEventListener("beforeunload", () => {
      if (autosaveTimer) {
        persistNotes();
      }
    });
  }

  function loadNotes() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((note) => ({
        id: ensureId(note.id),
        title: typeof note.title === "string" ? note.title : deriveTitle(note.content ?? ""),
        content: typeof note.content === "string" ? note.content : "",
        updatedAt: parseTimestamp(note.updatedAt),
        isCustomTitle: Boolean(note.isCustomTitle)
      }));
    } catch (error) {
      return [];
    }
  }

  function persistNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (error) {
      console.error("Failed to persist notes", error);
    }
  }

  function getSortedNotes() {
    return [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function createNote() {
    const timestamp = Date.now();
    const newNote = {
      id: generateId(timestamp),
      title: "Untitled",
      content: "",
      updatedAt: timestamp,
      isCustomTitle: false
    };
    notes.push(newNote);
    activeId = newNote.id;
    persistNotes();
    renderNotesList();
    syncEditorWithSelection();
    focusEditor();
  }

  function setActiveNote(noteId) {
    if (!noteId || noteId === activeId) return;
    activeId = noteId;
    syncEditorWithSelection();
    renderNotesList();
  }

  function getActiveNote() {
    return notes.find((note) => note.id === activeId) ?? null;
  }

  function syncEditorWithSelection() {
    const note = getActiveNote();
    if (!note) {
      elements.textarea.value = "";
      elements.textarea.disabled = true;
      elements.preview.innerHTML = '<p class="empty-hint">Select a note to start editing.</p>';
      elements.activeTitle.textContent = "Select a note";
      elements.renameBtn.disabled = true;
      elements.deleteBtn.disabled = true;
      return;
    }
    elements.textarea.disabled = false;
    elements.textarea.value = note.content;
    elements.activeTitle.textContent = note.title || "Untitled";
    elements.renameBtn.disabled = false;
    elements.deleteBtn.disabled = false;
    updatePreview(note.content);
  }

  function handleEditorInput(event) {
    const note = getActiveNote();
    if (!note) return;
    note.content = event.target.value;
    note.updatedAt = Date.now();
    if (!note.isCustomTitle) {
      note.title = deriveTitle(note.content);
    }
    updatePreview(note.content);
    renderNotesList();
    scheduleAutosave();
  }

  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      persistNotes();
      showToast("Changes saved");
    }, SAVE_DEBOUNCE_MS);
  }

  function handleManualSave() {
    const note = getActiveNote();
    if (!note) return;
    note.updatedAt = Date.now();
    persistNotes();
    renderNotesList();
    showToast("Note saved");
  }

  function renderNotesList() {
    const query = searchQuery.trim().toLowerCase();
    const sorted = getSortedNotes();
    const filtered = query
      ? sorted.filter((note) =>
          note.title.toLowerCase().includes(query) || note.content.toLowerCase().includes(query)
        )
      : sorted;

    elements.notesList.innerHTML = "";

    if (!filtered.length) {
      elements.notesEmptyState.hidden = false;
      elements.notesEmptyState.textContent = notes.length
        ? "No notes match your search."
        : "No notes yet. Create your first one to get started.";
      return;
    }

    elements.notesEmptyState.hidden = true;

    filtered.forEach((note) => {
      const listItem = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.noteId = note.id;
      button.className = note.id === activeId ? "note-card active" : "note-card";
      button.innerHTML = getNoteCardMarkup(note, query);
      listItem.appendChild(button);
      elements.notesList.appendChild(listItem);
    });
  }

  function getNoteCardMarkup(note, query) {
    const title = highlightTerm(note.title || "Untitled", query);
    const snippetSource = getSnippet(note.content);
    const snippet = highlightTerm(snippetSource || "No content yet", query);
    return `
      <div class="note-card__title">
        <h3>${title}</h3>
        <time>${formatTimestamp(note.updatedAt)}</time>
      </div>
      <p class="note-card__preview">${snippet}</p>
    `;
  }

  function getSnippet(content) {
    return content.replace(/\s+/g, " ").trim().slice(0, 120);
  }

  function highlightTerm(text, query) {
    const safe = escapeHtml(text);
    if (!query) return safe;
    const pattern = new RegExp(`(${escapeRegex(query)})`, "gi");
    return safe.replace(pattern, "<mark>$1</mark>");
  }

  function updatePreview(content) {
    const clean = content.trim();
    elements.preview.innerHTML = clean ? parseMarkdown(clean) : '<p class="empty-hint">Start typing to see the preview.</p>';
  }

  function parseMarkdown(markdown) {
    const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
    let html = "";
    let inList = false;
    let inCode = false;
    const codeBuffer = [];

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("```") && !inCode) {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        inCode = true;
        return;
      }

      if (trimmed.startsWith("```") && inCode) {
        html += `<pre><code>${escapeHtml(codeBuffer.join("\n"))}</code></pre>`;
        codeBuffer.length = 0;
        inCode = false;
        return;
      }

      if (inCode) {
        codeBuffer.push(line);
        return;
      }

      if (!trimmed) {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        html += "<br>";
        return;
      }

      if (trimmed.startsWith("- ")) {
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        html += `<li>${applyInline(trimmed.slice(2))}</li>`;
        return;
      }

      if (inList) {
        html += "</ul>";
        inList = false;
      }

      if (/^#{1,3}\s+/.test(trimmed)) {
        const level = trimmed.match(/^#{1,3}/)[0].length;
        const text = trimmed.replace(/^#{1,3}\s+/, "");
        html += `<h${level}>${applyInline(text)}</h${level}>`;
        return;
      }

      html += `<p>${applyInline(trimmed)}</p>`;
    });

    if (inList) {
      html += "</ul>";
    }

    if (inCode) {
      html += `<pre><code>${escapeHtml(codeBuffer.join("\n"))}</code></pre>`;
    }

    return html || "";
  }

  function applyInline(text) {
    let output = escapeHtml(text);
    output = output.replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`);
    output = output.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    output = output.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    output = output.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return output;
  }

  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (char) => {
      const replacements = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      };
      return replacements[char] || char;
    });
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function deriveTitle(content) {
    const line = content
      .split(/\r?\n/)
      .map((entry) => entry.trim())
      .find(Boolean);
    if (!line) return "Untitled";
    return line.length > 70 ? `${line.slice(0, 67)}...` : line;
  }

  function showToast(message) {
    if (!message) return;
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    toastTimer = setTimeout(() => {
      elements.toast.classList.remove("show");
    }, 2000);
  }

  function openRenameModal() {
    const note = getActiveNote();
    if (!note) return;
    elements.renameInput.value = note.isCustomTitle ? note.title : "";
    elements.renameModal.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => elements.renameInput.focus());
  }

  function closeRenameModal() {
    elements.renameModal.setAttribute("aria-hidden", "true");
    elements.renameInput.value = "";
  }

  function isModalHidden() {
    return elements.renameModal.getAttribute("aria-hidden") !== "false";
  }

  function confirmRename() {
    const note = getActiveNote();
    if (!note) return;
    const value = elements.renameInput.value.trim();
    if (value) {
      note.title = value;
      note.isCustomTitle = true;
    } else {
      note.title = deriveTitle(note.content);
      note.isCustomTitle = false;
    }
    note.updatedAt = Date.now();
    persistNotes();
    renderNotesList();
    syncEditorWithSelection();
    closeRenameModal();
    showToast("Title updated");
  }

  function handleDelete() {
    const note = getActiveNote();
    if (!note) return;
    if (!window.confirm("Delete this note? This cannot be undone.")) {
      return;
    }
    notes = notes.filter((item) => item.id !== note.id);
    const sorted = getSortedNotes();
    activeId = sorted[0]?.id ?? null;
    persistNotes();
    renderNotesList();
    syncEditorWithSelection();
    showToast("Note deleted");
  }

  function exportNotes() {
    const payload = {
      exportedAt: new Date().toISOString(),
      notes
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `markdown-notes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast("Notes exported");
  }

  function handleImport(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!window.confirm("Import will replace your current notes. Continue?")) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const incoming = Array.isArray(parsed?.notes) ? parsed.notes : parsed;
        const normalized = normalizeImportedNotes(incoming);
        notes = normalized;
        const sorted = getSortedNotes();
        activeId = sorted[0]?.id ?? null;
        persistNotes();
        renderNotesList();
        syncEditorWithSelection();
        showToast("Notes imported");
      } catch (error) {
        alert("Import failed. Please choose a valid JSON export.");
      }
    };
    reader.readAsText(file);
  }

  function normalizeImportedNotes(raw) {
    if (!Array.isArray(raw)) {
      throw new Error("Invalid payload");
    }
    return raw.map((note) => {
      const content = typeof note.content === "string" ? note.content : "";
      return {
        id: typeof note.id === "string" ? note.id : generateId(Date.now()),
        title: typeof note.title === "string" && note.title.trim().length
          ? note.title.trim()
          : deriveTitle(content),
        content,
        updatedAt: parseTimestamp(note.updatedAt),
        isCustomTitle: Boolean(note.isCustomTitle && note.title && note.title.trim())
      };
    });
  }

  function formatTimestamp(timestamp) {
    return dateFormatter.format(timestamp);
  }

  function generateId(seed = Date.now()) {
    return `note-${seed}-${Math.random().toString(16).slice(2, 8)}`;
  }

  function parseTimestamp(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string") {
      const parsed = Date.parse(value);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }
    return Date.now();
  }

  function ensureId(value) {
    if (typeof value === "string" && value.trim().length) {
      return value;
    }
    if (typeof window.crypto !== "undefined" && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return generateId(Date.now());
  }

  function focusEditor() {
    requestAnimationFrame(() => elements.textarea.focus());
  }
})();

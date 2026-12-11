import { noteStore } from "./store.js";
import { renderMarkdown, extractOutline } from "./markdown.js";
import {
  $, $$, icon, escapeHTML, debounce, downloadFile, safeFilename,
  formatDate, relativeDate, getExcerpt, getWordStats, normalizeTags, uid,
} from "./utils.js";

const PREFERENCES_KEY = "zhixu-preferences-v1";
const DRAFT_KEY = "zhixu-editor-draft-v1";

function loadPreferences() {
  try { return JSON.parse(localStorage.getItem(PREFERENCES_KEY) || "{}"); }
  catch { return {}; }
}

const preferences = loadPreferences();
const state = {
  view: "all",
  categoryId: null,
  tag: null,
  query: "",
  sort: preferences.sort || "updated-desc",
  layout: preferences.layout || "grid",
  theme: document.documentElement.dataset.theme || "light",
  editorFavorite: false,
  activeReaderId: null,
};

let draftTimer;
let confirmResolve = null;
let lastStoreError = "";

function savePreferences() {
  localStorage.setItem(PREFERENCES_KEY, JSON.stringify({
    sort: state.sort,
    layout: state.layout,
    theme: state.theme,
  }));
}

function getCategory(id) {
  return noteStore.getCategory(id) || { id: "cat-general", name: "随想收集", color: "#8b7355" };
}

function getVisibleNotes() {
  let notes = [...noteStore.data.notes];
  if (state.view === "favorites") notes = notes.filter((note) => note.favorite);
  if (state.view === "recent") {
    const cutoff = Date.now() - 30 * 86400000;
    notes = notes.filter((note) => new Date(note.updatedAt).getTime() >= cutoff);
  }
  if (state.categoryId) notes = notes.filter((note) => note.category === state.categoryId);
  if (state.tag) notes = notes.filter((note) => note.tags.includes(state.tag));
  if (state.query) {
    const query = state.query.toLocaleLowerCase("zh-CN");
    notes = notes.filter((note) => {
      const category = getCategory(note.category).name;
      return [note.title, note.content, note.tags.join(" "), category]
        .join(" ").toLocaleLowerCase("zh-CN").includes(query);
    });
  }
  const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
  notes.sort((a, b) => {
    if (state.sort === "created-desc") return new Date(b.createdAt) - new Date(a.createdAt);
    if (state.sort === "title-asc") return collator.compare(a.title, b.title);
    if (state.sort === "favorite-first") return Number(b.favorite) - Number(a.favorite) || new Date(b.updatedAt) - new Date(a.updatedAt);
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });
  return notes;
}

function getTagCounts() {
  const tags = new Map();
  noteStore.data.notes.forEach((note) => note.tags.forEach((tag) => tags.set(tag, (tags.get(tag) || 0) + 1)));
  return [...tags.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
}

function renderNavigation() {
  const { notes, categories } = noteStore.data;
  $("#all-count").textContent = notes.length;
  $("#favorite-count").textContent = notes.filter((note) => note.favorite).length;
  $$("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === state.view && !state.categoryId && !state.tag);
  });
  $("#category-list").innerHTML = categories.map((category) => {
    const count = notes.filter((note) => note.category === category.id).length;
    return `<button class="category-item ${state.categoryId === category.id ? "active" : ""}" data-category="${escapeHTML(category.id)}">
      <span class="category-dot" style="background:${category.color}"></span><span>${escapeHTML(category.name)}</span><span class="nav-count">${count}</span>
    </button>`;
  }).join("");
  $("#storage-size").textContent = `${(noteStore.getStorageSize() / 1024).toFixed(1)} KB · 仅保存在此浏览器`;
}

function renderStats() {
  $("#stat-notes").textContent = noteStore.data.notes.length;
  $("#stat-favorites").textContent = noteStore.data.notes.filter((note) => note.favorite).length;
  $("#stat-tags").textContent = getTagCounts().length;
  $("#stat-categories").textContent = noteStore.data.categories.length;
}

function noteCardTemplate(note) {
  const category = getCategory(note.category);
  const stats = getWordStats(note.content);
  return `<article class="note-card" style="--category-color:${category.color}" data-open-note="${escapeHTML(note.id)}" tabindex="0" role="button" aria-label="阅读：${escapeHTML(note.title)}">
    <div class="note-card-top"><span class="note-category"><span class="category-dot" style="background:${category.color}"></span>${escapeHTML(category.name)}</span><div class="note-card-actions"><button type="button" class="favorite-btn ${note.favorite ? "active" : ""}" data-favorite-id="${escapeHTML(note.id)}" aria-label="${note.favorite ? "取消收藏" : "收藏"}" title="${note.favorite ? "取消收藏" : "收藏"}">${icon("star")}</button><button type="button" class="note-delete-btn" data-delete-note="${escapeHTML(note.id)}" aria-label="删除笔记：${escapeHTML(note.title)}" title="删除笔记">${icon("trash")}</button></div></div>
    <h3>${escapeHTML(note.title)}</h3>
    <p class="note-excerpt">${escapeHTML(getExcerpt(note.content))}</p>
    <div class="note-card-footer"><div class="note-tags">${note.tags.slice(0, 3).map((tag) => `<button class="note-tag" data-tag="${escapeHTML(tag)}">#${escapeHTML(tag)}</button>`).join("")}${note.tags.length > 3 ? `<span class="note-tag">+${note.tags.length - 3}</span>` : ""}</div><span class="note-date" title="${stats.words} 字 · 更新于 ${formatDate(note.updatedAt, true)}">${icon("clock")}${relativeDate(note.updatedAt)}</span></div>
  </article>`;
}

function emptyStateTemplate() {
  const filtered = state.query || state.tag || state.categoryId || state.view !== "all";
  return `<div class="empty-state"><span class="empty-illustration">${icon(filtered ? "search" : "notes")}</span><h3>${filtered ? "没有找到匹配的笔记" : "从第一篇笔记开始"}</h3><p>${filtered ? "试试更换关键词，或清除分类与标签筛选。" : "记录一个想法、一条方法，或今天真正理解的一件事。"}</p><button class="button button-primary" ${filtered ? "data-clear-filters" : "data-new-note"}>${icon(filtered ? "close" : "plus")}${filtered ? "清除筛选" : "新建笔记"}</button></div>`;
}

function renderActiveFilters() {
  const filters = [];
  if (state.categoryId) filters.push({ type: "category", label: getCategory(state.categoryId).name });
  if (state.tag) filters.push({ type: "tag", label: `# ${state.tag}` });
  if (state.query) filters.push({ type: "query", label: `搜索：${state.query}` });
  const container = $("#active-filters");
  container.hidden = filters.length === 0;
  container.innerHTML = filters.map((filter) => `<button class="filter-chip" data-remove-filter="${filter.type}">${escapeHTML(filter.label)}${icon("close")}</button>`).join("") + (filters.length > 1 ? `<button class="filter-chip" data-clear-filters>全部清除</button>` : "");
}

function renderDirectory(notes) {
  const { categories } = noteStore.data;
  $("#directory-content").innerHTML = categories.map((category) => {
    const categoryNotes = notes.filter((note) => note.category === category.id);
    return `<section class="directory-section"><header class="directory-section-header"><span class="category-dot" style="background:${category.color}"></span><h3>${escapeHTML(category.name)}</h3><span>${categoryNotes.length} 篇笔记</span></header><div>${categoryNotes.length ? categoryNotes.map((note) => `<button class="directory-note" data-open-note="${escapeHTML(note.id)}">${icon("notes")}<div><strong>${escapeHTML(note.title)}</strong><small>更新于 ${formatDate(note.updatedAt)} · ${getWordStats(note.content).words} 字</small></div><span class="note-tags">${note.tags.slice(0, 2).map((tag) => `<span class="note-tag">#${escapeHTML(tag)}</span>`).join("")}</span>${icon("chevron-right")}</button>`).join("") : `<p class="directory-empty">这个分类暂时还没有笔记</p>`}</div></section>`;
  }).join("") + `<section class="all-tags-section"><h3>标签索引</h3><div class="tag-cloud">${getTagCounts().map(([tag, count]) => `<button data-tag="${escapeHTML(tag)}"># ${escapeHTML(tag)} · ${count}</button>`).join("") || `<span class="directory-empty">暂无标签</span>`}</div></section>`;
}

function renderContent() {
  const notes = getVisibleNotes();
  const isDirectory = state.view === "directory";
  const hasPersonalizedView = isDirectory || state.categoryId || state.tag || state.query || state.view !== "all";
  $("#welcome-header").hidden = Boolean(hasPersonalizedView);
  $("#stats-row").hidden = Boolean(hasPersonalizedView);
  $("#list-heading").hidden = isDirectory;
  $("#notes-container").hidden = isDirectory;
  $("#directory-view").hidden = !isDirectory;
  $("#active-filters").hidden = isDirectory;

  let title = "全部笔记";
  let description = "所有灵感与思考，都在这里。";
  if (state.view === "favorites") { title = "我的收藏"; description = "值得反复阅读的重点内容。"; }
  if (state.view === "recent") { title = "最近更新"; description = "近 30 天内持续生长的想法。"; }
  if (state.categoryId) { title = getCategory(state.categoryId).name; description = "当前知识分类下的全部笔记。"; }
  if (state.tag) { title = `# ${state.tag}`; description = "通过标签连接不同分类的知识。"; }
  if (state.query) { title = `“${state.query}”的搜索结果`; description = "搜索范围包括标题、正文、分类和标签。"; }
  $("#view-title").textContent = title;
  $("#view-description").textContent = `${description} · ${notes.length} 篇`;

  const container = $("#notes-container");
  container.classList.toggle("list-layout", state.layout === "list");
  container.innerHTML = notes.length ? notes.map(noteCardTemplate).join("") : emptyStateTemplate();
  $$("[data-layout]").forEach((button) => button.classList.toggle("active", button.dataset.layout === state.layout));
  if (isDirectory) renderDirectory(notes);
  else renderActiveFilters();
}

function renderInsight() {
  const notes = [...noteStore.data.notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const focus = notes.find((note) => note.favorite) || notes[0];
  $("#focus-card").innerHTML = focus ? `<p class="eyebrow">今日回顾</p><h3>${escapeHTML(focus.title)}</h3><p>${escapeHTML(getExcerpt(focus.content, 90))}</p><button data-open-note="${escapeHTML(focus.id)}">继续阅读 ${icon("chevron-right")}</button>` : `<p class="eyebrow">今日回顾</p><h3>从记录开始生长</h3><p>新建一篇笔记，这里会为你推荐值得回顾的内容。</p>`;

  const categories = noteStore.data.categories
    .map((category) => ({ ...category, notes: notes.filter((note) => note.category === category.id) }))
    .sort((a, b) => b.notes.length - a.notes.length).slice(0, 4);
  $("#mini-directory-content").innerHTML = categories.map((category) => `<div class="mini-directory-item"><button class="mini-category-button" data-category="${escapeHTML(category.id)}"><span class="category-dot" style="background:${category.color}"></span><span>${escapeHTML(category.name)}</span><small>${category.notes.length}</small></button>${category.notes.slice(0, 2).map((note) => `<a href="#" class="mini-note-link" data-open-note="${escapeHTML(note.id)}">${escapeHTML(note.title)}</a>`).join("")}</div>`).join("");

  const tags = getTagCounts();
  $("#tag-total").textContent = `${tags.length} 个`;
  $("#tag-cloud").innerHTML = tags.slice(0, 12).map(([tag, count]) => `<button class="${state.tag === tag ? "active" : ""}" data-tag="${escapeHTML(tag)}" title="${count} 篇笔记"># ${escapeHTML(tag)}</button>`).join("") || `<span class="directory-empty">添加标签后即可在这里快速筛选</span>`;
}

function renderCategoryManager() {
  $("#category-manager-list").innerHTML = noteStore.data.categories.map((category) => {
    const count = noteStore.data.notes.filter((note) => note.category === category.id).length;
    return `<div class="category-manager-item" data-manager-id="${escapeHTML(category.id)}"><input type="color" value="${category.color}" aria-label="${escapeHTML(category.name)}的颜色"><input type="text" value="${escapeHTML(category.name)}" maxlength="30" aria-label="分类名称"><small>${count} 篇</small><button class="icon-btn" data-save-category="${escapeHTML(category.id)}" title="保存分类" aria-label="保存分类">${icon("check")}</button><button class="icon-btn" data-delete-category="${escapeHTML(category.id)}" title="删除分类" aria-label="删除分类" ${category.id === "cat-general" ? "disabled" : ""}>${icon("trash")}</button></div>`;
  }).join("");
}

function renderAll() {
  renderNavigation();
  renderStats();
  renderContent();
  renderInsight();
  if ($("#category-dialog").open) renderCategoryManager();
}

function setView(view) {
  state.view = view;
  state.categoryId = null;
  state.tag = null;
  state.query = "";
  $("#search-input").value = "";
  $("#clear-search-btn").hidden = true;
  if (view === "recent") { state.sort = "updated-desc"; $("#sort-select").value = state.sort; }
  closeSidebar();
  renderAll();
  $(".main-content").scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearFilters() {
  state.view = "all";
  state.categoryId = null;
  state.tag = null;
  state.query = "";
  $("#search-input").value = "";
  $("#clear-search-btn").hidden = true;
  renderAll();
}

function showToast(message, { type = "success", action = null, duration = 3500 } = {}) {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `${icon(type === "error" ? "info" : "check")}<span>${escapeHTML(message)}</span>${action ? `<button type="button">${icon("undo")}${escapeHTML(action.label)}</button>` : ""}`;
  if (action) $("button", toast).addEventListener("click", () => { action.callback(); toast.remove(); });
  $("#toast-region").appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

function openConfirm(title, message, okText = "确认") {
  if (confirmResolve) confirmResolve(false);
  $("#confirm-title").textContent = title;
  $("#confirm-message").textContent = message;
  $("#confirm-ok").textContent = okText;
  $("#confirm-dialog").showModal();
  return new Promise((resolve) => { confirmResolve = resolve; });
}

function settleConfirm(result) {
  const resolve = confirmResolve;
  confirmResolve = null;
  if ($("#confirm-dialog").open) $("#confirm-dialog").close();
  if (resolve) resolve(result);
}

async function deleteNote(id) {
  const note = noteStore.getNote(id);
  if (!note) {
    showToast("笔记不存在或已被删除", { type: "error" });
    return;
  }
  const confirmed = await openConfirm("删除这篇笔记？", `“${note.title}”将从本地笔记中移除。删除后可在提示消失前撤销。`, "删除笔记");
  if (!confirmed) return;
  const deleted = noteStore.deleteNote(id);
  if (!deleted) {
    showToast(noteStore.lastError || "删除失败，笔记可能已被移除，请刷新后重试。", { type: "error", duration: 7000 });
    return;
  }
  clearTimeout(draftTimer);
  const draft = getDraft();
  if (draft?.id === id) {
    try { localStorage.removeItem(DRAFT_KEY); }
    catch (error) { console.warn("清理已删除笔记的草稿失败。", error); }
  }
  if (state.activeReaderId === id) state.activeReaderId = null;
  if ($("#note-dialog").open) $("#note-dialog").close();
  if ($("#reader-dialog").open) $("#reader-dialog").close();
  showToast("笔记已删除", { duration: 6500, action: { label: "撤销", callback: () => {
    const restored = noteStore.restoreNote(note);
    showToast(restored ? "笔记已恢复" : (noteStore.lastError || "笔记恢复失败，请通过备份还原。"), { type: restored ? "success" : "error" });
  } } });
}

/* ---------- Editor ---------- */
function getDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); }
  catch { return null; }
}

function setEditorFavorite(value) {
  state.editorFavorite = Boolean(value);
  const button = $("#editor-favorite");
  button.classList.toggle("active", state.editorFavorite);
  button.setAttribute("aria-pressed", String(state.editorFavorite));
  $("span", button).textContent = state.editorFavorite ? "已收藏" : "收藏";
}

function updateEditorPreview() {
  const content = $("#note-content").value;
  $("#editor-preview").innerHTML = content.trim() ? renderMarkdown(content) : `<p class="dialog-description">在左侧输入 Markdown 内容，这里会显示实时预览。</p>`;
  const stats = getWordStats(content);
  $("#editor-word-count").textContent = `${stats.words} 字 · 约 ${stats.minutes} 分钟`;
}

function readEditorDraft() {
  return {
    id: $("#note-id").value || null,
    title: $("#note-title").value,
    content: $("#note-content").value,
    category: $("#note-category").value,
    tags: $("#note-tags").value,
    favorite: state.editorFavorite,
  };
}

function saveDraft() {
  const draft = readEditorDraft();
  try {
    if (!draft.id && !draft.title.trim() && !draft.content.trim() && !draft.tags.trim()) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    $("#draft-status").textContent = "本地草稿已保存";
  } catch { $("#draft-status").textContent = "草稿暂时无法保存"; }
}

function scheduleDraft() {
  $("#draft-status").textContent = "正在保存草稿…";
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 450);
}

function setEditorMode(mode) {
  if (mode === "split" && matchMedia("(max-width: 680px)").matches) mode = "edit";
  $("#editor-panes").className = `editor-panes mode-${mode}`;
  $$("[data-editor-mode]").forEach((button) => button.classList.toggle("active", button.dataset.editorMode === mode));
  if (mode !== "edit") updateEditorPreview();
}

function openEditor(id = null) {
  const note = id ? noteStore.getNote(id) : null;
  if (id && !note) return;
  const draft = getDraft();
  const canRestoreDraft = draft && (draft.id === id || (!draft.id && !id)) && (draft.title || draft.content || draft.tags);
  const values = canRestoreDraft ? draft : note || {
    id: "", title: "", content: "", category: state.categoryId || "cat-general", tags: [], favorite: false,
  };
  $("#note-id").value = values.id || "";
  $("#note-title").value = values.title || "";
  $("#note-content").value = values.content || "";
  $("#note-tags").value = Array.isArray(values.tags) ? values.tags.join(", ") : values.tags || "";
  $("#note-category").innerHTML = noteStore.data.categories.map((category) => `<option value="${escapeHTML(category.id)}">${escapeHTML(category.name)}</option>`).join("");
  $("#note-category").value = noteStore.getCategory(values.category) ? values.category : "cat-general";
  $("#editor-dialog-title").textContent = note ? "编辑笔记" : "新建笔记";
  $("#delete-note-btn").hidden = !note;
  setEditorFavorite(values.favorite);
  setEditorMode(matchMedia("(max-width: 680px)").matches ? "edit" : "split");
  updateEditorPreview();
  $("#note-dialog").showModal();
  if (canRestoreDraft) showToast("已恢复上次未保存的草稿");
  setTimeout(() => $("#note-title").focus(), 80);
}

function applyMarkdown(action) {
  const textarea = $("#note-content");
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end);
  let replacement = selected;
  let cursorOffset = 0;
  if (action === "heading") replacement = `## ${selected || "小节标题"}`;
  if (action === "bold") replacement = `**${selected || "加粗文字"}**`;
  if (action === "italic") replacement = `*${selected || "斜体文字"}*`;
  if (action === "list") replacement = (selected || "列表项目").split("\n").map((line) => `- ${line}`).join("\n");
  if (action === "quote") replacement = (selected || "引用内容").split("\n").map((line) => `> ${line}`).join("\n");
  if (action === "link") { replacement = `[${selected || "链接文字"}](https://example.com)`; cursorOffset = replacement.indexOf("https://"); }
  if (action === "code") replacement = selected && !selected.includes("\n") ? `\`${selected}\`` : `\`\`\`\n${selected || "在这里输入代码"}\n\`\`\``;
  textarea.setRangeText(replacement, start, end, "end");
  textarea.focus();
  if (!selected && cursorOffset) textarea.setSelectionRange(start + cursorOffset, start + cursorOffset + 15);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

/* ---------- Reader ---------- */
function renderReader(id) {
  const note = noteStore.getNote(id);
  if (!note) return;
  state.activeReaderId = id;
  const category = getCategory(note.category);
  const stats = getWordStats(note.content);
  $("#reader-meta").innerHTML = `<span class="note-category"><span class="category-dot" style="background:${category.color}"></span>${escapeHTML(category.name)}</span><span>·</span><span>更新于 ${formatDate(note.updatedAt, true)}</span>`;
  $("#reader-title").textContent = note.title;
  $("#reader-tags").innerHTML = note.tags.map((tag) => `<button class="note-tag" data-tag="${escapeHTML(tag)}"># ${escapeHTML(tag)}</button>`).join("");
  $("#reader-content").innerHTML = renderMarkdown(note.content || "这篇笔记还没有正文。");
  const outline = extractOutline(note.content);
  $("#reader-outline").innerHTML = outline.length ? `<h3>本文目录</h3>${outline.map((item) => `<a href="#${item.id}" class="level-${item.level}" data-scroll-heading="${item.id}">${escapeHTML(item.text)}</a>`).join("")}` : "";
  $("#reader-stats").textContent = `${stats.words} 字 · 预计阅读 ${stats.minutes} 分钟`;
  $("#reader-favorite-btn").classList.toggle("active", note.favorite);
}

function openReader(id) {
  if (!noteStore.getNote(id)) return;
  renderReader(id);
  if (!$("#reader-dialog").open) $("#reader-dialog").showModal();
  $("#reader-dialog").scrollTop = 0;
}

/* ---------- Import & export ---------- */
function yamlString(value) { return JSON.stringify(String(value || "")); }

function noteToMarkdown(note) {
  const category = getCategory(note.category).name;
  return `---\ntitle: ${yamlString(note.title)}\ncategory: ${yamlString(category)}\ntags: ${JSON.stringify(note.tags)}\nfavorite: ${note.favorite}\ncreatedAt: ${note.createdAt}\nupdatedAt: ${note.updatedAt}\n---\n\n${note.content}`;
}

function unquote(value = "") {
  const clean = value.trim();
  try { if ((clean.startsWith('"') && clean.endsWith('"'))) return JSON.parse(clean); } catch { /* use plain text */ }
  return clean.replace(/^['"]|['"]$/g, "");
}

function parseMarkdownDocument(text, filename) {
  let body = text.replace(/^\uFEFF/, "");
  const metadata = {};
  const frontMatter = body.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (frontMatter) {
    frontMatter[1].split("\n").forEach((line) => {
      const separator = line.indexOf(":");
      if (separator > 0) metadata[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
    });
    body = body.slice(frontMatter[0].length);
  }
  let tags = [];
  if (metadata.tags) {
    try { tags = normalizeTags(JSON.parse(metadata.tags)); }
    catch { tags = normalizeTags(metadata.tags.replace(/^\[|\]$/g, "")); }
  }
  const headingTitle = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const title = unquote(metadata.title) || headingTitle || filename.replace(/\.(md|markdown)$/i, "") || "导入的笔记";
  const categoryName = unquote(metadata.category);
  const importedCategoryId = categoryName ? "imported-category" : "cat-general";
  return {
    categories: categoryName ? [{ id: importedCategoryId, name: categoryName, color: "#347a64" }] : [],
    notes: [{
      id: uid("import"), title, content: body.trim(), category: importedCategoryId,
      tags, favorite: metadata.favorite === "true", createdAt: metadata.createdAt, updatedAt: metadata.updatedAt,
    }],
  };
}

async function handleImportFile(file) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) { showToast("文件超过 10 MB，请拆分后再导入", { type: "error" }); return; }
  try {
    const text = await file.text();
    const isJSON = file.name.toLowerCase().endsWith(".json") || file.type === "application/json";
    const payload = isJSON ? JSON.parse(text) : parseMarkdownDocument(text, file.name);
    const count = noteStore.mergeData(payload);
    showToast(`已合并导入 ${count} 篇笔记，现有内容已保留`);
  } catch (error) {
    console.error("导入失败", error);
    showToast(`导入失败：${error.message || "文件格式无法识别"}`, { type: "error", duration: 6000 });
  } finally { $("#import-file-input").value = ""; }
}

function exportJSON() {
  const data = noteStore.exportData();
  downloadFile(`知序笔记备份-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
  $("#export-menu").open = false;
  showToast("JSON 完整备份已导出");
}

function exportAllMarkdown() {
  if (!noteStore.data.notes.length) { showToast("当前没有可导出的笔记", { type: "error" }); return; }
  const content = noteStore.data.notes.map(noteToMarkdown).join("\n\n<!-- 下一篇笔记 -->\n\n");
  downloadFile(`知序笔记合集-${new Date().toISOString().slice(0, 10)}.md`, content, "text/markdown;charset=utf-8");
  $("#export-menu").open = false;
  showToast("全部 Markdown 已导出");
}

/* ---------- Navigation & global events ---------- */
function openSidebar() {
  $("#sidebar").classList.add("open");
  $("#sidebar-overlay").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeSidebar() {
  $("#sidebar").classList.remove("open");
  $("#sidebar-overlay").hidden = true;
  document.body.style.overflow = "";
}

$("#new-note-btn").addEventListener("click", () => { closeSidebar(); openEditor(); });
$("#mobile-menu-btn").addEventListener("click", openSidebar);
$("#sidebar-close").addEventListener("click", closeSidebar);
$("#sidebar-overlay").addEventListener("click", closeSidebar);
$("#import-btn").addEventListener("click", () => $("#import-file-input").click());
$("#import-file-input").addEventListener("change", (event) => handleImportFile(event.target.files[0]));
$("#export-json-btn").addEventListener("click", exportJSON);
$("#export-markdown-btn").addEventListener("click", exportAllMarkdown);
$("#sort-select").value = state.sort;
$("#sort-select").addEventListener("change", (event) => { state.sort = event.target.value; savePreferences(); renderContent(); });

const runSearch = debounce((value) => { state.query = value.trim(); renderAll(); }, 120);
$("#search-input").addEventListener("input", (event) => {
  $("#clear-search-btn").hidden = !event.target.value;
  runSearch(event.target.value);
});
$("#clear-search-btn").addEventListener("click", () => { state.query = ""; $("#search-input").value = ""; $("#clear-search-btn").hidden = true; renderAll(); $("#search-input").focus(); });

$("#theme-toggle").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = state.theme;
  $("#theme-toggle use").setAttribute("href", state.theme === "dark" ? "#icon-sun" : "#icon-moon");
  savePreferences();
});
$("#theme-toggle use").setAttribute("href", state.theme === "dark" ? "#icon-sun" : "#icon-moon");

$("#note-content").addEventListener("input", () => { updateEditorPreview(); scheduleDraft(); });
$("#note-form").addEventListener("input", (event) => { if (event.target.id !== "note-content") scheduleDraft(); });
$("#note-form").addEventListener("change", scheduleDraft);
$("#editor-favorite").addEventListener("click", () => { setEditorFavorite(!state.editorFavorite); scheduleDraft(); });
$$("[data-editor-mode]").forEach((button) => button.addEventListener("click", () => setEditorMode(button.dataset.editorMode)));
$$("[data-markdown]").forEach((button) => button.addEventListener("click", () => applyMarkdown(button.dataset.markdown)));
$("#note-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const draft = readEditorDraft();
  const values = {
    title: draft.title.trim() || "未命名笔记",
    content: draft.content,
    category: draft.category,
    tags: normalizeTags(draft.tags),
    favorite: draft.favorite,
  };
  const saved = draft.id ? noteStore.updateNote(draft.id, values) : noteStore.createNote(values);
  localStorage.removeItem(DRAFT_KEY);
  clearTimeout(draftTimer);
  $("#note-dialog").close();
  showToast(draft.id ? "笔记修改已保存" : "新笔记已创建");
  state.activeReaderId = saved.id;
});
$("#delete-note-btn").addEventListener("click", () => deleteNote($("#note-id").value));

$("#reader-favorite-btn").addEventListener("click", () => {
  if (!state.activeReaderId) return;
  noteStore.toggleFavorite(state.activeReaderId);
  renderReader(state.activeReaderId);
});
$("#reader-edit-btn").addEventListener("click", () => { const id = state.activeReaderId; $("#reader-dialog").close(); openEditor(id); });
$("#reader-delete-btn").addEventListener("click", () => {
  if (state.activeReaderId) deleteNote(state.activeReaderId);
});
$("#reader-export-btn").addEventListener("click", () => {
  const note = noteStore.getNote(state.activeReaderId);
  if (!note) return;
  downloadFile(`${safeFilename(note.title)}.md`, noteToMarkdown(note), "text/markdown;charset=utf-8");
  showToast("Markdown 笔记已导出");
});

$("#manage-categories-btn").addEventListener("click", () => { renderCategoryManager(); $("#category-dialog").showModal(); });
$("#category-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const result = noteStore.addCategory($("#new-category-name").value, $("#new-category-color").value);
  if (result.error) { showToast(result.error, { type: "error" }); return; }
  $("#new-category-name").value = "";
  showToast("分类已添加");
});
$("#show-guide-btn").addEventListener("click", () => { closeSidebar(); $("#guide-dialog").showModal(); });
$("#confirm-ok").addEventListener("click", () => settleConfirm(true));
$("#confirm-cancel").addEventListener("click", () => settleConfirm(false));
$("#confirm-dialog").addEventListener("cancel", (event) => { event.preventDefault(); settleConfirm(false); });

$("#today-label").textContent = `${new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" }).format(new Date())} · 今日宜记录`;

noteStore.subscribe(() => {
  renderAll();
  if (noteStore.lastError && noteStore.lastError !== lastStoreError) {
    lastStoreError = noteStore.lastError;
    showToast(noteStore.lastError, { type: "error", duration: 7000 });
  }
});

document.addEventListener("click", async (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) { setView(viewButton.dataset.view); return; }

  const deleteButton = event.target.closest("[data-delete-note]");
  if (deleteButton) {
    event.preventDefault(); event.stopPropagation();
    await deleteNote(deleteButton.dataset.deleteNote); return;
  }

  const favoriteButton = event.target.closest("[data-favorite-id]");
  if (favoriteButton) { event.preventDefault(); event.stopPropagation(); noteStore.toggleFavorite(favoriteButton.dataset.favoriteId); return; }

  const tagButton = event.target.closest("[data-tag]");
  if (tagButton) {
    event.preventDefault(); event.stopPropagation();
    state.tag = tagButton.dataset.tag; state.categoryId = null; state.view = "all";
    if ($("#reader-dialog").open) $("#reader-dialog").close();
    closeSidebar(); renderAll(); return;
  }

  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton) {
    state.categoryId = categoryButton.dataset.category; state.tag = null; state.view = "all"; state.query = "";
    $("#search-input").value = ""; $("#clear-search-btn").hidden = true;
    closeSidebar(); renderAll(); return;
  }

  const removeFilter = event.target.closest("[data-remove-filter]");
  if (removeFilter) {
    const type = removeFilter.dataset.removeFilter;
    if (type === "category") state.categoryId = null;
    if (type === "tag") state.tag = null;
    if (type === "query") { state.query = ""; $("#search-input").value = ""; $("#clear-search-btn").hidden = true; }
    renderAll(); return;
  }

  if (event.target.closest("[data-clear-filters]")) { clearFilters(); return; }
  if (event.target.closest("[data-new-note]")) { openEditor(); return; }

  const closeButton = event.target.closest("[data-close-dialog]");
  if (closeButton) { $(`#${closeButton.dataset.closeDialog}`).close(); return; }

  const outlineLink = event.target.closest("[data-scroll-heading]");
  if (outlineLink) {
    event.preventDefault();
    const target = $(`#${CSS.escape(outlineLink.dataset.scrollHeading)}`, $("#reader-content"));
    target?.scrollIntoView({ behavior: "smooth", block: "start" }); return;
  }

  const noteTarget = event.target.closest("[data-open-note]");
  if (noteTarget) { event.preventDefault(); openReader(noteTarget.dataset.openNote); return; }

  const saveCategory = event.target.closest("[data-save-category]");
  if (saveCategory) {
    const row = saveCategory.closest(".category-manager-item");
    const result = noteStore.renameCategory(saveCategory.dataset.saveCategory, $('input[type="text"]', row).value, $('input[type="color"]', row).value);
    showToast(result.error || "分类已更新", { type: result.error ? "error" : "success" }); return;
  }

  const deleteCategory = event.target.closest("[data-delete-category]");
  if (deleteCategory) {
    const category = noteStore.getCategory(deleteCategory.dataset.deleteCategory);
    if (!category) return;
    const confirmed = await openConfirm("删除这个分类？", `“${category.name}”中的笔记不会被删除，将自动移入「随想收集」。`, "删除分类");
    if (confirmed) {
      const result = noteStore.deleteCategory(category.id);
      if (state.categoryId === category.id) state.categoryId = null;
      showToast(result.error || "分类已删除，笔记已移入随想收集", { type: result.error ? "error" : "success" });
    }
    return;
  }

  if (!event.target.closest("#export-menu")) $("#export-menu").open = false;
});

document.addEventListener("keydown", (event) => {
  const modifier = event.ctrlKey || event.metaKey;
  if (modifier && event.key.toLowerCase() === "n") { event.preventDefault(); if (!$("dialog[open]")) openEditor(); }
  if (modifier && event.key.toLowerCase() === "k") { event.preventDefault(); if ($("dialog[open]")) return; $("#search-input").focus(); $("#search-input").select(); }
  if (modifier && event.key.toLowerCase() === "s" && $("#note-dialog").open) { event.preventDefault(); $("#note-form").requestSubmit(); }
  if (event.key === "Escape") closeSidebar();
  if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-open-note]")) { event.preventDefault(); openReader(event.target.dataset.openNote); }
});

window.addEventListener("resize", debounce(() => { if (innerWidth > 900) closeSidebar(); }, 150));
window.addEventListener("beforeunload", () => { if ($("#note-dialog").open) saveDraft(); });

renderAll();
if (noteStore.lastError) showToast(noteStore.lastError, { type: "error", duration: 7000 });

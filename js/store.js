import { createSeedData } from "./data.js";
import { normalizeTags, uid } from "./utils.js";

const STORAGE_KEY = "zhixu-notes-v1";
const BACKUP_VERSION = 1;

function cleanText(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function normalizeCategory(category) {
  if (!category || typeof category !== "object") return null;
  const name = cleanText(category.name).trim().slice(0, 30);
  if (!name) return null;
  return {
    id: cleanText(category.id, uid("cat")),
    name,
    color: /^#[0-9a-f]{6}$/i.test(category.color) ? category.color : "#347a64",
  };
}

function normalizeNote(note) {
  if (!note || typeof note !== "object") return null;
  const now = new Date().toISOString();
  return {
    id: cleanText(note.id, uid("note")),
    title: cleanText(note.title).trim() || "未命名笔记",
    content: cleanText(note.content),
    category: cleanText(note.category, "cat-general"),
    tags: normalizeTags(note.tags),
    favorite: Boolean(note.favorite),
    createdAt: !Number.isNaN(Date.parse(note.createdAt)) ? note.createdAt : now,
    updatedAt: !Number.isNaN(Date.parse(note.updatedAt)) ? note.updatedAt : now,
  };
}

function normalizeData(input) {
  const source = input?.data || input;
  const rawNotes = Array.isArray(source) ? source : source?.notes;
  const rawCategories = Array.isArray(source?.categories) ? source.categories : [];
  const categories = rawCategories.map(normalizeCategory).filter(Boolean);
  if (!categories.some((category) => category.id === "cat-general")) {
    categories.unshift({ id: "cat-general", name: "随想收集", color: "#8b7355" });
  }
  const categoryIds = new Set(categories.map((category) => category.id));
  const notes = (Array.isArray(rawNotes) ? rawNotes : []).map(normalizeNote).filter(Boolean).map((note) => ({
    ...note,
    category: categoryIds.has(note.category) ? note.category : "cat-general",
  }));
  return { notes, categories };
}

export class NoteStore {
  constructor() {
    this.listeners = new Set();
    this.lastError = "";
    this.data = this.load();
    this.save();
  }

  load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return createSeedData();
      const parsed = normalizeData(JSON.parse(saved));
      if (!Array.isArray(JSON.parse(saved)?.notes) && !Array.isArray(JSON.parse(saved)?.data?.notes)) {
        return createSeedData();
      }
      return parsed;
    } catch (error) {
      console.warn("读取本地笔记失败，已载入示例数据。", error);
      this.lastError = "本地数据读取失败，当前显示示例内容。可导入备份恢复。";
      return createSeedData();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      this.lastError = "";
      return true;
    } catch (error) {
      console.error("保存本地笔记失败。", error);
      this.lastError = "浏览器存储空间不足或不可用，请立即导出 JSON 备份。";
      return false;
    }
  }

  commit() {
    this.save();
    this.listeners.forEach((listener) => listener(this.data));
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getNote(id) {
    return this.data.notes.find((note) => note.id === id);
  }

  getCategory(id) {
    return this.data.categories.find((category) => category.id === id);
  }

  createNote(values = {}) {
    const now = new Date().toISOString();
    const note = normalizeNote({
      id: uid("note"),
      title: "未命名笔记",
      content: "",
      category: this.data.categories[0]?.id || "cat-general",
      tags: [],
      favorite: false,
      ...values,
      createdAt: now,
      updatedAt: now,
    });
    this.data.notes.unshift(note);
    this.commit();
    return note;
  }

  updateNote(id, values) {
    const index = this.data.notes.findIndex((note) => note.id === id);
    if (index < 0) return null;
    this.data.notes[index] = normalizeNote({
      ...this.data.notes[index],
      ...values,
      id,
      createdAt: this.data.notes[index].createdAt,
      updatedAt: new Date().toISOString(),
    });
    this.commit();
    return this.data.notes[index];
  }

  deleteNote(id) {
    const index = this.data.notes.findIndex((note) => note.id === id);
    if (index < 0) return null;
    const [deleted] = this.data.notes.splice(index, 1);
    if (!this.save()) {
      this.data.notes.splice(index, 0, deleted);
      return null;
    }
    this.listeners.forEach((listener) => listener(this.data));
    return deleted;
  }

  restoreNote(note) {
    if (!note) return null;
    const existing = this.getNote(note.id);
    if (existing) return existing;
    const restored = normalizeNote(note);
    this.data.notes.unshift(restored);
    if (!this.save()) {
      this.data.notes = this.data.notes.filter((item) => item.id !== restored.id);
      return null;
    }
    this.listeners.forEach((listener) => listener(this.data));
    return restored;
  }

  toggleFavorite(id) {
    const note = this.getNote(id);
    if (!note) return null;
    return this.updateNote(id, { favorite: !note.favorite });
  }

  addCategory(name, color = "#347a64") {
    const cleanName = String(name || "").trim().slice(0, 30);
    if (!cleanName) return { error: "请输入分类名称。" };
    if (this.data.categories.some((category) => category.name.toLowerCase() === cleanName.toLowerCase())) {
      return { error: "这个分类已经存在。" };
    }
    const category = { id: uid("cat"), name: cleanName, color };
    this.data.categories.push(category);
    this.commit();
    return { category };
  }

  renameCategory(id, name, color) {
    const category = this.getCategory(id);
    if (!category) return { error: "分类不存在。" };
    const cleanName = String(name || "").trim().slice(0, 30);
    if (!cleanName) return { error: "分类名称不能为空。" };
    category.name = cleanName;
    if (/^#[0-9a-f]{6}$/i.test(color)) category.color = color;
    this.commit();
    return { category };
  }

  deleteCategory(id) {
    if (id === "cat-general") return { error: "默认分类用于收纳未分类笔记，不能删除。" };
    if (!this.getCategory(id)) return { error: "分类不存在。" };
    this.data.categories = this.data.categories.filter((category) => category.id !== id);
    this.data.notes.forEach((note) => {
      if (note.category === id) note.category = "cat-general";
    });
    this.commit();
    return { success: true };
  }

  mergeData(payload) {
    const incoming = normalizeData(payload);
    if (!Array.isArray(payload?.notes) && !Array.isArray(payload?.data?.notes) && !Array.isArray(payload)) {
      throw new Error("备份文件中没有找到笔记数据。");
    }
    const categoryMap = new Map();
    incoming.categories.forEach((category) => {
      let target = this.data.categories.find((item) => item.id === category.id || item.name === category.name);
      if (!target) {
        target = { ...category };
        if (this.data.categories.some((item) => item.id === target.id)) target.id = uid("cat");
        this.data.categories.push(target);
      }
      categoryMap.set(category.id, target.id);
    });
    const importedNotes = incoming.notes.map((note) => ({
      ...note,
      id: this.getNote(note.id) ? uid("note") : note.id,
      category: categoryMap.get(note.category) || "cat-general",
    }));
    this.data.notes.unshift(...importedNotes);
    this.commit();
    return importedNotes.length;
  }

  replaceData(payload) {
    const next = normalizeData(payload);
    if (!Array.isArray(payload?.notes) && !Array.isArray(payload?.data?.notes) && !Array.isArray(payload)) {
      throw new Error("备份文件中没有找到笔记数据。");
    }
    this.data = next;
    this.commit();
  }

  exportData() {
    return {
      app: "知序 · 智能学习笔记与知识管理系统",
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      notes: this.data.notes,
      categories: this.data.categories,
    };
  }

  getStorageSize() {
    return new Blob([JSON.stringify(this.data)]).size;
  }
}

export const noteStore = new NoteStore();

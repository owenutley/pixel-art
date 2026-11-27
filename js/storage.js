(function (global) {
  'use strict';

  const DB_NAME = 'pixart-studio-db';
  const DB_VERSION = 1;
  const STORE_NAME = 'projects';
  const AUTOSAVE_KEY = 'autosave-active';
  const CUSTOM_PALETTE_KEY = 'pixart-custom-palette';

  function sanitizeHexList(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (typeof item !== 'string') continue;
      const hex = item.trim().toLowerCase();
      if (/^#[0-9a-f]{6}$/.test(hex) && !seen.has(hex)) {
        seen.add(hex);
        out.push(hex);
      }
    }
    return out;
  }

  function loadCustomPalette() {
    try {
      const raw = localStorage.getItem(CUSTOM_PALETTE_KEY);
      if (!raw) return [];
      return sanitizeHexList(JSON.parse(raw));
    } catch {
      return [];
    }
  }

  function saveCustomPalette(palette) {
    try {
      const clean = sanitizeHexList(palette);
      localStorage.setItem(CUSTOM_PALETTE_KEY, JSON.stringify(clean));
      return true;
    } catch {
      return false;
    }
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function serializeProject(project) {
    return {
      version: 1,
      name: project.name,
      width: project.width,
      height: project.height,
      fps: project.fps,
      activeFrameIndex: project.activeFrameIndex,
      palette: project.palette,
      frames: project.frames.map(f => ({
        id: f.id,
        data: Array.from(f.data)
      }))
    };
  }

  function deserializeProject(raw) {
    if (!raw || !raw.width || !raw.height || !Array.isArray(raw.frames)) {
      return null;
    }
    const expectedLen = raw.width * raw.height * 4;
    const frames = raw.frames.map(f => {
      const arr = new Uint8ClampedArray(expectedLen);
      if (f.data && f.data.length === expectedLen) {
        arr.set(f.data);
      }
      return {
        id: f.id || ('f_' + Math.random().toString(36).slice(2, 10)),
        data: arr
      };
    });
    if (frames.length === 0) {
      frames.push({
        id: 'f_' + Math.random().toString(36).slice(2, 10),
        data: new Uint8ClampedArray(expectedLen)
      });
    }
    return {
      name: raw.name || 'untitled-sprite',
      width: raw.width,
      height: raw.height,
      fps: raw.fps || 8,
      frames,
      activeFrameIndex: Math.max(0, Math.min(raw.activeFrameIndex || 0, frames.length - 1)),
      palette: Array.isArray(raw.palette) && raw.palette.length
        ? raw.palette
        : [...global.PixArt.State.PALETTES.pico8]
    };
  }

  async function saveAutosave(project) {
    const payload = serializeProject(project);
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload, AUTOSAVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return true;
    } catch {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
  }

  async function loadAutosave() {
    try {
      const db = await openDb();
      const raw = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(AUTOSAVE_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return deserializeProject(raw);
    } catch {
      try {
        const str = localStorage.getItem(AUTOSAVE_KEY);
        return str ? deserializeProject(JSON.parse(str)) : null;
      } catch {
        return null;
      }
    }
  }

  function downloadProjectFile(project) {
    const payload = JSON.stringify(serializeProject(project));
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name || 'sprite'}.pixproj.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function readProjectFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const proj = deserializeProject(parsed);
          if (!proj) reject(new Error('Invalid project file format.'));
          else resolve(proj);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  global.PixArt = global.PixArt || {};
  global.PixArt.Storage = {
    saveAutosave,
    loadAutosave,
    downloadProjectFile,
    readProjectFile,
    loadCustomPalette,
    saveCustomPalette
  };
})(window);

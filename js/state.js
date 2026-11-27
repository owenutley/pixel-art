(function (global) {
  'use strict';

  const PALETTES = {
    pico8: [
      '#000000', '#1d2b53', '#7e2553', '#008751',
      '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
      '#ff004d', '#ffa300', '#ffec27', '#00e436',
      '#29adff', '#83769c', '#ff77a8', '#ffccaa'
    ],
    endesga16: [
      '#e4a672', '#b86f50', '#743f39', '#3f2832',
      '#9e2835', '#e53b44', '#fb922b', '#ffe762',
      '#63c64d', '#327345', '#193d3f', '#4f6781',
      '#afbfd2', '#ffffff', '#2ce8f4', '#0484d1'
    ],
    gameboy: [
      '#0f380f', '#306230', '#8bac0f', '#9bbc0f',
      '#081820', '#346856', '#88c070', '#e0f8d0'
    ]
  };

  function uid() {
    return 'f_' + Math.random().toString(36).slice(2, 10);
  }

  function createBlankFrame(width, height) {
    return {
      id: uid(),
      data: new Uint8ClampedArray(width * height * 4)
    };
  }

  function cloneFrame(frame) {
    return {
      id: uid(),
      data: new Uint8ClampedArray(frame.data)
    };
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return { r: 255, g: 107, b: 107 };
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function createProject(width = 32, height = 32, name = 'untitled-sprite') {
    return {
      name,
      width,
      height,
      fps: 8,
      frames: [createBlankFrame(width, height)],
      activeFrameIndex: 0,
      palette: [...PALETTES.pico8]
    };
  }

  const state = {
    project: createProject(32, 32),
    tool: 'pencil',
    brushSize: 1,
    symX: false,
    symY: false,
    color: { r: 255, g: 107, b: 107, a: 255, hex: '#ff6b6b' },
    customPalette: [],
    view: {
      zoom: 14,
      panX: 0,
      panY: 0,
      showGrid: true
    },
    onion: {
      enabled: false,
      prev: 1,
      next: 1,
      opacity: 0.30,
      tint: true
    },
    playback: {
      playing: false,
      loop: true,
      scale: 'fit',
      previewIndex: 0
    },
    history: {
      undo: [],
      redo: [],
      max: 50
    }
  };

  function getActiveFrame() {
    return state.project.frames[state.project.activeFrameIndex];
  }

  function snapshotProject() {
    return {
      width: state.project.width,
      height: state.project.height,
      activeFrameIndex: state.project.activeFrameIndex,
      frames: state.project.frames.map(f => ({
        id: f.id,
        data: new Uint8ClampedArray(f.data)
      }))
    };
  }

  function restoreSnapshot(snap) {
    if (snap.width && snap.height) {
      state.project.width = snap.width;
      state.project.height = snap.height;
    }
    state.project.frames = snap.frames.map(f => ({
      id: f.id,
      data: new Uint8ClampedArray(f.data)
    }));
    state.project.activeFrameIndex = Math.min(
      snap.activeFrameIndex,
      state.project.frames.length - 1
    );
  }

  function pushHistory() {
    state.history.undo.push(snapshotProject());
    if (state.history.undo.length > state.history.max) {
      state.history.undo.shift();
    }
    state.history.redo = [];
  }

  function undo() {
    if (state.history.undo.length === 0) return false;
    state.history.redo.push(snapshotProject());
    const prev = state.history.undo.pop();
    restoreSnapshot(prev);
    return true;
  }

  function redo() {
    if (state.history.redo.length === 0) return false;
    state.history.undo.push(snapshotProject());
    const next = state.history.redo.pop();
    restoreSnapshot(next);
    return true;
  }

  function clearHistory() {
    state.history.undo = [];
    state.history.redo = [];
  }

  global.PixArt = global.PixArt || {};
  global.PixArt.State = {
    PALETTES,
    state,
    createProject,
    createBlankFrame,
    cloneFrame,
    getActiveFrame,
    pushHistory,
    undo,
    redo,
    clearHistory,
    hexToRgb,
    rgbToHex
  };
})(window);

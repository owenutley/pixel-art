(function (global) {
  'use strict';

  const {
    PALETTES,
    state,
    createProject,
    getActiveFrame,
    pushHistory,
    undo,
    redo,
    clearHistory,
    hexToRgb,
    rgbToHex
  } = global.PixArt.State;

  const {
    saveAutosave,
    loadAutosave,
    downloadProjectFile,
    readProjectFile,
    loadCustomPalette,
    saveCustomPalette
  } = global.PixArt.Storage;

  const { renderMain, renderPreview } = global.PixArt.Renderer;
  const Tools = global.PixArt.Tools;
  const Timeline = global.PixArt.Timeline;
  const Exporter = global.PixArt.Exporter;

  // DOM References
  const el = {
    projectNameInput: document.getElementById('projectNameInput'),
    saveIndicator: document.getElementById('saveIndicator'),
    btnNewProject: document.getElementById('btnNewProject'),
    btnResizeCanvas: document.getElementById('btnResizeCanvas'),
    btnColorShift: document.getElementById('btnColorShift'),
    btnUndo: document.getElementById('btnUndo'),
    btnRedo: document.getElementById('btnRedo'),
    btnImportPng: document.getElementById('btnImportPng'),
    btnExportPng: document.getElementById('btnExportPng'),
    btnExportSheet: document.getElementById('btnExportSheet'),
    btnSaveJson: document.getElementById('btnSaveJson'),
    btnLoadJson: document.getElementById('btnLoadJson'),

    toolGrid: document.getElementById('toolGrid'),
    btnClearFrame: document.getElementById('btnClearFrame'),
    brushSize: document.getElementById('brushSize'),
    brushSizeVal: document.getElementById('brushSizeVal'),
    symX: document.getElementById('symX'),
    symY: document.getElementById('symY'),

    colorPicker: document.getElementById('colorPicker'),
    hexInput: document.getElementById('hexInput'),
    btnAddSwatch: document.getElementById('btnAddSwatch'),
    alphaSlider: document.getElementById('alphaSlider'),
    alphaVal: document.getElementById('alphaVal'),
    palettePreset: document.getElementById('palettePreset'),
    paletteGrid: document.getElementById('paletteGrid'),
    customPaletteGrid: document.getElementById('customPaletteGrid'),
    customPaletteEmpty: document.getElementById('customPaletteEmpty'),
    btnAddCustomColor: document.getElementById('btnAddCustomColor'),
    btnClearCustomPalette: document.getElementById('btnClearCustomPalette'),

    canvasDims: document.getElementById('canvasDims'),
    cursorCoords: document.getElementById('cursorCoords'),
    toggleGrid: document.getElementById('toggleGrid'),
    btnZoomOut: document.getElementById('btnZoomOut'),
    btnZoomIn: document.getElementById('btnZoomIn'),
    btnZoomFit: document.getElementById('btnZoomFit'),
    zoomLabel: document.getElementById('zoomLabel'),
    canvasViewport: document.getElementById('canvasViewport'),
    mainCanvas: document.getElementById('mainCanvas'),

    previewCanvas: document.getElementById('previewCanvas'),
    btnPlayPause: document.getElementById('btnPlayPause'),
    loopToggle: document.getElementById('loopToggle'),
    frameCounter: document.getElementById('frameCounter'),
    fpsSlider: document.getElementById('fpsSlider'),
    fpsVal: document.getElementById('fpsVal'),
    previewScale: document.getElementById('previewScale'),

    onionEnabled: document.getElementById('onionEnabled'),
    onionPrev: document.getElementById('onionPrev'),
    onionPrevVal: document.getElementById('onionPrevVal'),
    onionNext: document.getElementById('onionNext'),
    onionNextVal: document.getElementById('onionNextVal'),
    onionOpacity: document.getElementById('onionOpacity'),
    onionOpacityVal: document.getElementById('onionOpacityVal'),
    onionTint: document.getElementById('onionTint'),

    btnAddFrame: document.getElementById('btnAddFrame'),
    btnDupFrame: document.getElementById('btnDupFrame'),
    btnMoveFrameLeft: document.getElementById('btnMoveFrameLeft'),
    btnMoveFrameRight: document.getElementById('btnMoveFrameRight'),
    btnDelFrame: document.getElementById('btnDelFrame'),
    timelineStrip: document.getElementById('timelineStrip'),

    newModal: document.getElementById('newModal'),
    newWidth: document.getElementById('newWidth'),
    newHeight: document.getElementById('newHeight'),
    btnCancelNew: document.getElementById('btnCancelNew'),
    btnConfirmNew: document.getElementById('btnConfirmNew'),

    resizeModal: document.getElementById('resizeModal'),
    resizeWidth: document.getElementById('resizeWidth'),
    resizeHeight: document.getElementById('resizeHeight'),
    resizeMode: document.getElementById('resizeMode'),
    resizeAnchor: document.getElementById('resizeAnchor'),
    btnCancelResize: document.getElementById('btnCancelResize'),
    btnConfirmResize: document.getElementById('btnConfirmResize'),

    colorShiftModal: document.getElementById('colorShiftModal'),
    colorShiftPicker: document.getElementById('colorShiftPicker'),
    colorShiftHex: document.getElementById('colorShiftHex'),
    colorShiftStrength: document.getElementById('colorShiftStrength'),
    colorShiftStrengthVal: document.getElementById('colorShiftStrengthVal'),
    colorShiftScope: document.getElementById('colorShiftScope'),
    btnCancelColorShift: document.getElementById('btnCancelColorShift'),
    btnConfirmColorShift: document.getElementById('btnConfirmColorShift'),

    exportModal: document.getElementById('exportModal'),
    exportScaleSelect: document.getElementById('exportScaleSelect'),
    btnCancelExport: document.getElementById('btnCancelExport'),
    btnConfirmExport: document.getElementById('btnConfirmExport'),

    fileInputPng: document.getElementById('fileInputPng'),
    fileInputJson: document.getElementById('fileInputJson')
  };

  let saveTimeout = null;
  let isDrawing = false;
  let isPanning = false;
  let spaceHeld = false;
  let panStart = { x: 0, y: 0, origX: 0, origY: 0 };
  let drawStart = null;
  let lastPt = null;
  let hoverPt = null;

  function scheduleAutosave() {
    el.saveIndicator.textContent = 'Saving...';
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
      const ok = await saveAutosave(state.project);
      el.saveIndicator.textContent = ok ? 'Saved' : 'Local';
    }, 350);
  }

  function updateHistoryButtons() {
    el.btnUndo.disabled = state.history.undo.length === 0;
    el.btnRedo.disabled = state.history.redo.length === 0;
  }

  function setColor(r, g, b, a = state.color.a) {
    state.color.r = r;
    state.color.g = g;
    state.color.b = b;
    state.color.a = a;
    state.color.hex = rgbToHex(r, g, b);
    el.colorPicker.value = state.color.hex;
    el.hexInput.value = state.color.hex;
    el.alphaSlider.value = a;
    el.alphaVal.textContent = Math.round((a / 255) * 100);
    renderPalette();
    renderCustomPalette();
  }

  function createSwatchButton(hex, title, onRemove) {
    const sw = document.createElement('button');
    sw.className = 'swatch' + (hex.toLowerCase() === state.color.hex.toLowerCase() ? ' active' : '');
    sw.style.backgroundColor = hex;
    sw.title = title;
    sw.addEventListener('click', () => {
      const rgb = hexToRgb(hex);
      setColor(rgb.r, rgb.g, rgb.b, state.color.a || 255);
    });
    if (onRemove) {
      sw.addEventListener('contextmenu', e => {
        e.preventDefault();
        onRemove(hex);
      });
    }
    return sw;
  }

  function renderPalette() {
    el.paletteGrid.innerHTML = '';
    state.project.palette.forEach(hex => {
      el.paletteGrid.appendChild(createSwatchButton(hex, hex));
    });
  }

  function renderCustomPalette() {
    el.customPaletteGrid.innerHTML = '';
    const hasColors = state.customPalette.length > 0;
    el.customPaletteEmpty.classList.toggle('hidden', hasColors);
    el.btnClearCustomPalette.disabled = !hasColors;

    state.customPalette.forEach(hex => {
      const sw = createSwatchButton(
        hex,
        `${hex} (Click to use, Right-click to remove)`,
        () => {
          state.customPalette = state.customPalette.filter(c => c !== hex);
          saveCustomPalette(state.customPalette);
          renderCustomPalette();
        }
      );
      el.customPaletteGrid.appendChild(sw);
    });
  }

  function addColorToCustomPalette(hex = state.color.hex) {
    const normalized = hex.toLowerCase();
    if (!state.customPalette.includes(normalized)) {
      state.customPalette.push(normalized);
      saveCustomPalette(state.customPalette);
      renderCustomPalette();
    }
  }

  function getHoverOverlay() {
    if (!hoverPt || isPanning) return null;
    const { width, height } = state.project;
    if (isDrawing && (state.tool === 'line' || state.tool === 'rect' || state.tool === 'ellipse') && drawStart) {
      let basePts = [];
      if (state.tool === 'line') basePts = Tools.bresenhamLine(drawStart.x, drawStart.y, hoverPt.x, hoverPt.y);
      else if (state.tool === 'rect') basePts = Tools.rectPoints(drawStart.x, drawStart.y, hoverPt.x, hoverPt.y);
      else if (state.tool === 'ellipse') basePts = Tools.ellipsePoints(drawStart.x, drawStart.y, hoverPt.x, hoverPt.y);

      const expanded = Tools.expandBrushAndSymmetry(basePts, width, height, state.brushSize, state.symX, state.symY);
      return expanded.map(p => ({ ...p, r: state.color.r, g: state.color.g, b: state.color.b, a: state.color.a }));
    }

    if (state.tool === 'pencil' || state.tool === 'eraser') {
      const pts = Tools.expandBrushAndSymmetry([hoverPt], width, height, state.brushSize, state.symX, state.symY);
      const a = state.tool === 'eraser' ? 0 : Math.min(180, state.color.a);
      return pts.map(p => ({ ...p, r: state.color.r, g: state.color.g, b: state.color.b, a }));
    }

    return null;
  }

  function refreshAll(skipTimeline = false) {
    el.canvasDims.textContent = `${state.project.width} × ${state.project.height}`;
    el.zoomLabel.textContent = `${Math.round((state.view.zoom / 14) * 100)}%`;
    renderMain(el.mainCanvas, getHoverOverlay());

    if (!state.playback.playing) {
      renderPreview(el.previewCanvas, state.project.activeFrameIndex);
      Timeline.updateCounter(el.frameCounter, state.project.activeFrameIndex, state.project.frames.length);
    }

    if (!skipTimeline) {
      Timeline.renderTimeline(el.timelineStrip, idx => {
        state.project.activeFrameIndex = idx;
        refreshAll();
        scheduleAutosave();
      });
    }
    updateHistoryButtons();
  }

  function fitZoomToViewport() {
    const rect = el.canvasViewport.getBoundingClientRect();
    const pad = 48;
    const availW = Math.max(100, rect.width - pad);
    const availH = Math.max(100, rect.height - pad);
    const z = Math.floor(Math.min(availW / state.project.width, availH / state.project.height));
    state.view.zoom = Math.max(2, Math.min(40, z));
    state.view.panX = 0;
    state.view.panY = 0;
    refreshAll(true);
  }

  function eventToPixel(e) {
    const rect = el.mainCanvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / state.view.zoom);
    const y = Math.floor((e.clientY - rect.top) / state.view.zoom);
    if (x < 0 || y < 0 || x >= state.project.width || y >= state.project.height) return null;
    return { x, y };
  }

  function applyPointsToActiveFrame(pts, erase) {
    const frame = getActiveFrame();
    const { width, height } = state.project;
    const r = erase ? 0 : state.color.r;
    const g = erase ? 0 : state.color.g;
    const b = erase ? 0 : state.color.b;
    const a = erase ? 0 : state.color.a;
    for (const p of pts) {
      Tools.setPixelRaw(frame, width, height, p.x, p.y, r, g, b, a);
    }
  }

  function selectTool(toolName) {
    state.tool = toolName;
    el.toolGrid.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === toolName);
    });
  }

  function bindCanvasEvents() {
    el.canvasViewport.addEventListener('mousedown', e => {
      if (e.button === 1 || (e.button === 0 && spaceHeld)) {
        isPanning = true;
        el.canvasViewport.classList.add('panning');
        panStart = { x: e.clientX, y: e.clientY, origX: state.view.panX, origY: state.view.panY };
        return;
      }

      if (e.button !== 0) return;
      const pt = eventToPixel(e);
      if (!pt) return;

      const frame = getActiveFrame();
      const { width, height } = state.project;

      if (e.altKey || state.tool === 'eyedropper') {
        const px = Tools.getPixelRaw(frame, width, height, pt.x, pt.y);
        if (px && px.a > 0) {
          setColor(px.r, px.g, px.b, px.a);
        }
        return;
      }

      if (state.tool === 'bucket') {
        pushHistory();
        Tools.floodFill(frame, width, height, pt.x, pt.y, state.color.r, state.color.g, state.color.b, state.color.a);
        refreshAll();
        scheduleAutosave();
        return;
      }

      isDrawing = true;
      drawStart = pt;
      lastPt = pt;
      pushHistory();

      if (state.tool === 'pencil' || state.tool === 'eraser') {
        const pts = Tools.expandBrushAndSymmetry([pt], width, height, state.brushSize, state.symX, state.symY);
        applyPointsToActiveFrame(pts, state.tool === 'eraser');
        refreshAll(true);
      }
    });

    window.addEventListener('mousemove', e => {
      if (isPanning) {
        state.view.panX = panStart.origX + (e.clientX - panStart.x);
        state.view.panY = panStart.origY + (e.clientY - panStart.y);
        renderMain(el.mainCanvas, null);
        return;
      }

      const pt = eventToPixel(e);
      hoverPt = pt;
      el.cursorCoords.textContent = pt ? `X: ${pt.x}, Y: ${pt.y}` : 'X: —, Y: —';

      if (isDrawing && pt) {
        const { width, height } = state.project;
        if (state.tool === 'pencil' || state.tool === 'eraser') {
          const line = Tools.bresenhamLine(lastPt.x, lastPt.y, pt.x, pt.y);
          const pts = Tools.expandBrushAndSymmetry(line, width, height, state.brushSize, state.symX, state.symY);
          applyPointsToActiveFrame(pts, state.tool === 'eraser');
          lastPt = pt;
        }
      }
      renderMain(el.mainCanvas, getHoverOverlay());
    });

    window.addEventListener('mouseup', () => {
      if (isPanning) {
        isPanning = false;
        el.canvasViewport.classList.remove('panning');
      }

      if (!isDrawing) return;
      if (drawStart && hoverPt && (state.tool === 'line' || state.tool === 'rect' || state.tool === 'ellipse')) {
        const { width, height } = state.project;
        let basePts = [];
        if (state.tool === 'line') basePts = Tools.bresenhamLine(drawStart.x, drawStart.y, hoverPt.x, hoverPt.y);
        else if (state.tool === 'rect') basePts = Tools.rectPoints(drawStart.x, drawStart.y, hoverPt.x, hoverPt.y);
        else if (state.tool === 'ellipse') basePts = Tools.ellipsePoints(drawStart.x, drawStart.y, hoverPt.x, hoverPt.y);

        const pts = Tools.expandBrushAndSymmetry(basePts, width, height, state.brushSize, state.symX, state.symY);
        applyPointsToActiveFrame(pts, false);
      }

      isDrawing = false;
      drawStart = null;
      lastPt = null;
      refreshAll();
      scheduleAutosave();
    });

    el.canvasViewport.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1 : -1;
      state.view.zoom = Math.max(2, Math.min(40, state.view.zoom + delta * 2));
      refreshAll(true);
    }, { passive: false });
  }

  function bindUIEvents() {
    el.projectNameInput.addEventListener('input', () => {
      state.project.name = el.projectNameInput.value.trim() || 'untitled-sprite';
      scheduleAutosave();
    });

    el.toolGrid.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
      btn.addEventListener('click', () => selectTool(btn.dataset.tool));
    });

    el.btnClearFrame.addEventListener('click', () => {
      pushHistory();
      Tools.clearFrame(getActiveFrame());
      refreshAll();
      scheduleAutosave();
    });

    el.brushSize.addEventListener('input', () => {
      state.brushSize = parseInt(el.brushSize.value, 10);
      el.brushSizeVal.textContent = state.brushSize;
    });

    el.symX.addEventListener('change', () => { state.symX = el.symX.checked; });
    el.symY.addEventListener('change', () => { state.symY = el.symY.checked; });

    document.querySelectorAll('[data-nudge]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [dx, dy] = btn.dataset.nudge.split(',').map(Number);
        pushHistory();
        Tools.nudgeFrame(getActiveFrame(), state.project.width, state.project.height, dx, dy);
        refreshAll();
        updateHistoryButtons();
        scheduleAutosave();
      });
    });

    document.querySelectorAll('[data-transform]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.transform;
        pushHistory();
        let dimsChanged = false;
        if (action === 'flip-h') {
          Tools.flipFrame(getActiveFrame(), state.project.width, state.project.height, 'h');
        } else if (action === 'flip-v') {
          Tools.flipFrame(getActiveFrame(), state.project.width, state.project.height, 'v');
        } else if (action === 'rot-cw' || action === 'rot-ccw') {
          dimsChanged = Tools.rotateTransform(
            state.project,
            getActiveFrame(),
            action === 'rot-cw' ? 'cw' : 'ccw'
          );
        }
        if (dimsChanged) fitZoomToViewport();
        refreshAll();
        updateHistoryButtons();
        scheduleAutosave();
      });
    });

    el.colorPicker.addEventListener('input', () => {
      const rgb = hexToRgb(el.colorPicker.value);
      setColor(rgb.r, rgb.g, rgb.b, state.color.a);
    });

    el.hexInput.addEventListener('change', () => {
      const val = el.hexInput.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        const rgb = hexToRgb(val);
        setColor(rgb.r, rgb.g, rgb.b, state.color.a);
      } else {
        el.hexInput.value = state.color.hex;
      }
    });

    el.alphaSlider.addEventListener('input', () => {
      const a = parseInt(el.alphaSlider.value, 10);
      setColor(state.color.r, state.color.g, state.color.b, a);
    });

    el.btnAddSwatch.addEventListener('click', () => {
      addColorToCustomPalette();
    });

    el.btnAddCustomColor.addEventListener('click', () => {
      addColorToCustomPalette();
    });

    el.btnClearCustomPalette.addEventListener('click', () => {
      if (state.customPalette.length === 0) return;
      state.customPalette = [];
      saveCustomPalette(state.customPalette);
      renderCustomPalette();
    });

    el.palettePreset.addEventListener('change', () => {
      const key = el.palettePreset.value;
      if (PALETTES[key]) {
        state.project.palette = [...PALETTES[key]];
        renderPalette();
        scheduleAutosave();
      }
    });

    el.toggleGrid.addEventListener('change', () => {
      state.view.showGrid = el.toggleGrid.checked;
      renderMain(el.mainCanvas, getHoverOverlay());
    });

    el.btnZoomIn.addEventListener('click', () => {
      state.view.zoom = Math.min(40, state.view.zoom + 2);
      refreshAll(true);
    });
    el.btnZoomOut.addEventListener('click', () => {
      state.view.zoom = Math.max(2, state.view.zoom - 2);
      refreshAll(true);
    });
    el.btnZoomFit.addEventListener('click', fitZoomToViewport);

    el.btnUndo.addEventListener('click', () => {
      if (undo()) { refreshAll(); scheduleAutosave(); }
    });
    el.btnRedo.addEventListener('click', () => {
      if (redo()) { refreshAll(); scheduleAutosave(); }
    });

    // Animation & Onion Skinning
    el.btnPlayPause.addEventListener('click', () => {
      Timeline.togglePlayback(el.previewCanvas, el.frameCounter, el.btnPlayPause);
    });
    el.loopToggle.addEventListener('change', () => {
      state.playback.loop = el.loopToggle.checked;
    });
    el.fpsSlider.addEventListener('input', () => {
      state.project.fps = parseInt(el.fpsSlider.value, 10);
      el.fpsVal.textContent = state.project.fps;
      Timeline.restartPlaybackIfPlaying(el.previewCanvas, el.frameCounter, el.btnPlayPause);
      scheduleAutosave();
    });
    el.previewScale.addEventListener('change', () => {
      state.playback.scale = el.previewScale.value;
      if (!state.playback.playing) {
        renderPreview(el.previewCanvas, state.project.activeFrameIndex);
      }
    });

    el.onionEnabled.addEventListener('change', () => {
      state.onion.enabled = el.onionEnabled.checked;
      renderMain(el.mainCanvas, getHoverOverlay());
    });
    el.onionPrev.addEventListener('input', () => {
      state.onion.prev = parseInt(el.onionPrev.value, 10);
      el.onionPrevVal.textContent = state.onion.prev;
      renderMain(el.mainCanvas, getHoverOverlay());
    });
    el.onionNext.addEventListener('input', () => {
      state.onion.next = parseInt(el.onionNext.value, 10);
      el.onionNextVal.textContent = state.onion.next;
      renderMain(el.mainCanvas, getHoverOverlay());
    });
    el.onionOpacity.addEventListener('input', () => {
      const pct = parseInt(el.onionOpacity.value, 10);
      state.onion.opacity = pct / 100;
      el.onionOpacityVal.textContent = pct;
      renderMain(el.mainCanvas, getHoverOverlay());
    });
    el.onionTint.addEventListener('change', () => {
      state.onion.tint = el.onionTint.checked;
      renderMain(el.mainCanvas, getHoverOverlay());
    });

    // Timeline buttons
    el.btnAddFrame.addEventListener('click', () => {
      Timeline.addBlankFrame();
      refreshAll();
      scheduleAutosave();
    });
    el.btnDupFrame.addEventListener('click', () => {
      Timeline.duplicateCurrentFrame();
      refreshAll();
      scheduleAutosave();
    });
    el.btnDelFrame.addEventListener('click', () => {
      if (Timeline.deleteCurrentFrame()) {
        refreshAll();
        scheduleAutosave();
      }
    });
    el.btnMoveFrameLeft.addEventListener('click', () => {
      if (Timeline.moveCurrentFrame(-1)) {
        refreshAll();
        scheduleAutosave();
      }
    });
    el.btnMoveFrameRight.addEventListener('click', () => {
      if (Timeline.moveCurrentFrame(1)) {
        refreshAll();
        scheduleAutosave();
      }
    });

    // Modals & File I/O
    el.btnNewProject.addEventListener('click', () => el.newModal.classList.remove('hidden'));
    el.btnCancelNew.addEventListener('click', () => el.newModal.classList.add('hidden'));
    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        el.newWidth.value = btn.dataset.size;
        el.newHeight.value = btn.dataset.size;
      });
    });
    el.btnConfirmNew.addEventListener('click', () => {
      const w = Math.max(4, Math.min(256, parseInt(el.newWidth.value, 10) || 32));
      const h = Math.max(4, Math.min(256, parseInt(el.newHeight.value, 10) || 32));
      Timeline.stopPlayback(el.btnPlayPause);
      state.project = createProject(w, h, 'untitled-sprite');
      el.projectNameInput.value = state.project.name;
      clearHistory();
      el.newModal.classList.add('hidden');
      fitZoomToViewport();
      renderPalette();
      refreshAll();
      scheduleAutosave();
    });

    el.btnResizeCanvas.addEventListener('click', () => {
      el.resizeWidth.value = state.project.width;
      el.resizeHeight.value = state.project.height;
      el.resizeAnchor.disabled = el.resizeMode.value === 'scale';
      el.resizeModal.classList.remove('hidden');
    });
    el.btnCancelResize.addEventListener('click', () => el.resizeModal.classList.add('hidden'));
    el.resizeMode.addEventListener('change', () => {
      el.resizeAnchor.disabled = el.resizeMode.value === 'scale';
    });
    document.querySelectorAll('.resize-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        el.resizeWidth.value = btn.dataset.size;
        el.resizeHeight.value = btn.dataset.size;
      });
    });
    el.btnConfirmResize.addEventListener('click', () => {
      const w = Math.max(4, Math.min(256, parseInt(el.resizeWidth.value, 10) || state.project.width));
      const h = Math.max(4, Math.min(256, parseInt(el.resizeHeight.value, 10) || state.project.height));
      if (w !== state.project.width || h !== state.project.height) {
        pushHistory();
        Tools.resizeAllFrames(state.project, w, h, el.resizeMode.value, el.resizeAnchor.value);
        fitZoomToViewport();
        refreshAll();
        scheduleAutosave();
      }
      el.resizeModal.classList.add('hidden');
    });

    let colorShiftOriginals = null;

    function restoreColorShiftOriginals() {
      if (!colorShiftOriginals) return;
      state.project.frames.forEach((f, idx) => {
        if (colorShiftOriginals[idx]) {
          f.data.set(colorShiftOriginals[idx]);
        }
      });
    }

    function applyColorShiftToFrames(useScopeAll) {
      const targetRgb = hexToRgb(el.colorShiftPicker.value);
      const strength = parseInt(el.colorShiftStrength.value, 10) / 100;
      if (useScopeAll) {
        state.project.frames.forEach(f => Tools.shiftFrameTone(f, targetRgb, strength));
      } else {
        Tools.shiftFrameTone(getActiveFrame(), targetRgb, strength);
      }
    }

    function previewColorShift() {
      if (!colorShiftOriginals) return;
      restoreColorShiftOriginals();
      applyColorShiftToFrames(el.colorShiftScope.value === 'all');
      refreshAll(true);
    }

    el.btnColorShift.addEventListener('click', () => {
      colorShiftOriginals = state.project.frames.map(f => new Uint8ClampedArray(f.data));
      el.colorShiftPicker.value = state.color.hex;
      el.colorShiftHex.value = state.color.hex;
      el.colorShiftStrength.value = 100;
      el.colorShiftStrengthVal.textContent = '100';
      el.colorShiftModal.classList.remove('hidden');
      previewColorShift();
    });

    el.colorShiftPicker.addEventListener('input', () => {
      el.colorShiftHex.value = el.colorShiftPicker.value;
      previewColorShift();
    });

    el.colorShiftHex.addEventListener('change', () => {
      const val = el.colorShiftHex.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        el.colorShiftPicker.value = val;
        previewColorShift();
      } else {
        el.colorShiftHex.value = el.colorShiftPicker.value;
      }
    });

    document.querySelectorAll('.tone-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const tone = btn.dataset.tone;
        el.colorShiftPicker.value = tone;
        el.colorShiftHex.value = tone;
        previewColorShift();
      });
    });

    el.colorShiftStrength.addEventListener('input', () => {
      el.colorShiftStrengthVal.textContent = el.colorShiftStrength.value;
      previewColorShift();
    });

    el.colorShiftScope.addEventListener('change', previewColorShift);

    el.btnCancelColorShift.addEventListener('click', () => {
      restoreColorShiftOriginals();
      colorShiftOriginals = null;
      el.colorShiftModal.classList.add('hidden');
      refreshAll();
    });

    el.btnConfirmColorShift.addEventListener('click', () => {
      restoreColorShiftOriginals();
      pushHistory();
      applyColorShiftToFrames(el.colorShiftScope.value === 'all');
      colorShiftOriginals = null;
      el.colorShiftModal.classList.add('hidden');
      refreshAll();
      updateHistoryButtons();
      scheduleAutosave();
    });

    el.btnExportPng.addEventListener('click', () => el.exportModal.classList.remove('hidden'));
    el.btnCancelExport.addEventListener('click', () => el.exportModal.classList.add('hidden'));
    el.btnConfirmExport.addEventListener('click', () => {
      const scale = parseInt(el.exportScaleSelect.value, 10) || 1;
      Exporter.exportFramePng(
        getActiveFrame(),
        state.project.width,
        state.project.height,
        scale,
        state.project.name
      );
      el.exportModal.classList.add('hidden');
    });

    el.btnExportSheet.addEventListener('click', () => {
      Exporter.exportSpritesheetPng(
        state.project.frames,
        state.project.width,
        state.project.height,
        state.project.name
      );
    });

    el.btnImportPng.addEventListener('click', () => el.fileInputPng.click());
    el.fileInputPng.addEventListener('change', async () => {
      const file = el.fileInputPng.files[0];
      if (!file) return;
      try {
        const rgba = await Exporter.importPngFile(file, state.project.width, state.project.height);
        pushHistory();
        getActiveFrame().data.set(rgba);
        refreshAll();
        scheduleAutosave();
      } catch (err) {
        alert(err.message);
      } finally {
        el.fileInputPng.value = '';
      }
    });

    el.btnSaveJson.addEventListener('click', () => downloadProjectFile(state.project));
    el.btnLoadJson.addEventListener('click', () => el.fileInputJson.click());
    el.fileInputJson.addEventListener('change', async () => {
      const file = el.fileInputJson.files[0];
      if (!file) return;
      try {
        const proj = await readProjectFile(file);
        Timeline.stopPlayback(el.btnPlayPause);
        state.project = proj;
        el.projectNameInput.value = proj.name;
        el.fpsSlider.value = proj.fps;
        el.fpsVal.textContent = proj.fps;
        clearHistory();
        fitZoomToViewport();
        renderPalette();
        refreshAll();
        scheduleAutosave();
      } catch (err) {
        alert(err.message);
      } finally {
        el.fileInputJson.value = '';
      }
    });
  }

  function bindShortcuts() {
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey ? redo() : undo()) {
          refreshAll();
          scheduleAutosave();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (redo()) { refreshAll(); scheduleAutosave(); }
        return;
      }

      if (e.code === 'Space') {
        spaceHeld = true;
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'b') selectTool('pencil');
      else if (key === 'e') selectTool('eraser');
      else if (key === 'g') selectTool('bucket');
      else if (key === 'i') selectTool('eyedropper');
      else if (key === 'l') selectTool('line');
      else if (key === 'r') selectTool('rect');
      else if (key === 'c') selectTool('ellipse');
      else if (key === 'o') {
        state.onion.enabled = !state.onion.enabled;
        el.onionEnabled.checked = state.onion.enabled;
        renderMain(el.mainCanvas, getHoverOverlay());
      } else if (key === '[') {
        if (state.project.activeFrameIndex > 0) {
          state.project.activeFrameIndex--;
          refreshAll();
        }
      } else if (key === ']') {
        if (state.project.activeFrameIndex < state.project.frames.length - 1) {
          state.project.activeFrameIndex++;
          refreshAll();
        }
      }
    });

    window.addEventListener('keyup', e => {
      if (e.code === 'Space') {
        spaceHeld = false;
      }
    });
  }

  async function init() {
    bindCanvasEvents();
    bindUIEvents();
    bindShortcuts();

    state.customPalette = loadCustomPalette();

    const saved = await loadAutosave();
    if (saved) {
      state.project = saved;
      el.projectNameInput.value = saved.name;
      el.fpsSlider.value = saved.fps;
      el.fpsVal.textContent = saved.fps;
    }

    renderPalette();
    renderCustomPalette();
    fitZoomToViewport();
    refreshAll();
  }

  init();
})(window);

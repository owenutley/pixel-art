(function (global) {
  'use strict';

  let playbackTimer = null;

  function renderTimeline(stripEl, onSelect) {
    const { state } = global.PixArt.State;
    const { renderFrameThumbnail } = global.PixArt.Renderer;
    const { frames, activeFrameIndex, width, height } = state.project;

    stripEl.innerHTML = '';
    frames.forEach((frame, index) => {
      const card = document.createElement('div');
      card.className = 'frame-card' + (index === activeFrameIndex ? ' active' : '');
      card.title = `Frame ${index + 1}`;

      const thumb = document.createElement('canvas');
      thumb.className = 'frame-thumb';
      renderFrameThumbnail(thumb, frame, width, height);

      const label = document.createElement('span');
      label.className = 'frame-num';
      label.textContent = `#${index + 1}`;

      card.appendChild(thumb);
      card.appendChild(label);
      card.addEventListener('click', () => onSelect(index));
      stripEl.appendChild(card);
    });
  }

  function addBlankFrame() {
    const { state, createBlankFrame, pushHistory } = global.PixArt.State;
    pushHistory();
    const { width, height, frames, activeFrameIndex } = state.project;
    const next = createBlankFrame(width, height);
    frames.splice(activeFrameIndex + 1, 0, next);
    state.project.activeFrameIndex = activeFrameIndex + 1;
  }

  function duplicateCurrentFrame() {
    const { state, cloneFrame, getActiveFrame, pushHistory } = global.PixArt.State;
    pushHistory();
    const active = getActiveFrame();
    const copy = cloneFrame(active);
    state.project.frames.splice(state.project.activeFrameIndex + 1, 0, copy);
    state.project.activeFrameIndex += 1;
  }

  function deleteCurrentFrame() {
    const { state, pushHistory } = global.PixArt.State;
    if (state.project.frames.length <= 1) return false;
    pushHistory();
    const idx = state.project.activeFrameIndex;
    state.project.frames.splice(idx, 1);
    if (state.project.activeFrameIndex >= state.project.frames.length) {
      state.project.activeFrameIndex = state.project.frames.length - 1;
    }
    return true;
  }

  function moveCurrentFrame(delta) {
    const { state, pushHistory } = global.PixArt.State;
    const idx = state.project.activeFrameIndex;
    const target = idx + delta;
    if (target < 0 || target >= state.project.frames.length) return false;
    pushHistory();
    const [moved] = state.project.frames.splice(idx, 1);
    state.project.frames.splice(target, 0, moved);
    state.project.activeFrameIndex = target;
    return true;
  }

  function updateCounter(counterEl, index, total) {
    counterEl.textContent = `${index + 1} / ${total}`;
  }

  function startPlayback(previewCanvas, counterEl, btnPlayPause) {
    stopPlayback(btnPlayPause);
    const { state } = global.PixArt.State;
    const { renderPreview } = global.PixArt.Renderer;

    state.playback.playing = true;
    state.playback.previewIndex = state.project.activeFrameIndex;
    if (btnPlayPause) btnPlayPause.textContent = '⏸ Pause';

    const tick = () => {
      const frames = state.project.frames;
      if (frames.length === 0) return;

      if (state.playback.previewIndex >= frames.length) {
        state.playback.previewIndex = 0;
      }

      renderPreview(previewCanvas, state.playback.previewIndex);
      updateCounter(counterEl, state.playback.previewIndex, frames.length);

      let next = state.playback.previewIndex + 1;
      if (next >= frames.length) {
        if (state.playback.loop) {
          next = 0;
        } else {
          stopPlayback(btnPlayPause);
          return;
        }
      }
      state.playback.previewIndex = next;
    };

    tick();
    const intervalMs = Math.max(16, Math.round(1000 / Math.max(1, state.project.fps)));
    playbackTimer = setInterval(tick, intervalMs);
  }

  function stopPlayback(btnPlayPause) {
    const { state } = global.PixArt.State;
    if (playbackTimer !== null) {
      clearInterval(playbackTimer);
      playbackTimer = null;
    }
    state.playback.playing = false;
    if (btnPlayPause) btnPlayPause.textContent = '▶ Play';
  }

  function togglePlayback(previewCanvas, counterEl, btnPlayPause) {
    const { state } = global.PixArt.State;
    if (state.playback.playing) {
      stopPlayback(btnPlayPause);
      global.PixArt.Renderer.renderPreview(previewCanvas, state.project.activeFrameIndex);
      updateCounter(counterEl, state.project.activeFrameIndex, state.project.frames.length);
    } else {
      startPlayback(previewCanvas, counterEl, btnPlayPause);
    }
  }

  function restartPlaybackIfPlaying(previewCanvas, counterEl, btnPlayPause) {
    const { state } = global.PixArt.State;
    if (state.playback.playing) {
      startPlayback(previewCanvas, counterEl, btnPlayPause);
    }
  }

  global.PixArt = global.PixArt || {};
  global.PixArt.Timeline = {
    renderTimeline,
    addBlankFrame,
    duplicateCurrentFrame,
    deleteCurrentFrame,
    moveCurrentFrame,
    updateCounter,
    startPlayback,
    stopPlayback,
    togglePlayback,
    restartPlaybackIfPlaying
  };
})(window);

(function (global) {
  'use strict';

  const offscreen = document.createElement('canvas');
  const offCtx = offscreen.getContext('2d');

  function frameToOffscreen(frame, width, height, tintRgb) {
    offscreen.width = width;
    offscreen.height = height;
    const imgData = offCtx.createImageData(width, height);
    if (!tintRgb) {
      imgData.data.set(frame.data);
    } else {
      const src = frame.data;
      const dst = imgData.data;
      const mix = 0.45;
      const inv = 1 - mix;
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        if (a > 0) {
          dst[i] = Math.round(src[i] * inv + tintRgb.r * mix);
          dst[i + 1] = Math.round(src[i + 1] * inv + tintRgb.g * mix);
          dst[i + 2] = Math.round(src[i + 2] * inv + tintRgb.b * mix);
          dst[i + 3] = a;
        }
      }
    }
    offCtx.putImageData(imgData, 0, 0);
    return offscreen;
  }

  function drawCheckerboard(ctx, width, height, zoom) {
    const tile = Math.max(4, Math.floor(zoom / 2));
    for (let y = 0; y < height * zoom; y += tile) {
      for (let x = 0; x < width * zoom; x += tile) {
        const even = ((Math.floor(x / tile) + Math.floor(y / tile)) & 1) === 0;
        ctx.fillStyle = even ? '#22262e' : '#2c313c';
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }

  function renderMain(mainCanvas, overlayPixels) {
    const { state, getActiveFrame } = global.PixArt.State;
    const { width, height, frames, activeFrameIndex } = state.project;
    const zoom = state.view.zoom;

    const targetW = Math.max(1, Math.round(width * zoom));
    const targetH = Math.max(1, Math.round(height * zoom));
    if (mainCanvas.width !== targetW || mainCanvas.height !== targetH) {
      mainCanvas.width = targetW;
      mainCanvas.height = targetH;
    }

    mainCanvas.style.transform = `translate(${state.view.panX}px, ${state.view.panY}px)`;

    const ctx = mainCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, targetW, targetH);

    // 1. Transparency checkerboard
    drawCheckerboard(ctx, width, height, zoom);

    // 2. Onion skinning (previous & next frames)
    if (state.onion.enabled) {
      const baseOp = state.onion.opacity;
      const prevTint = state.onion.tint ? { r: 255, g: 75, b: 95 } : null;
      const nextTint = state.onion.tint ? { r: 75, g: 165, b: 255 } : null;

      for (let k = state.onion.prev; k >= 1; k--) {
        const idx = activeFrameIndex - k;
        if (idx >= 0) {
          ctx.save();
          ctx.globalAlpha = baseOp / k;
          frameToOffscreen(frames[idx], width, height, prevTint);
          ctx.drawImage(offscreen, 0, 0, targetW, targetH);
          ctx.restore();
        }
      }

      for (let k = state.onion.next; k >= 1; k--) {
        const idx = activeFrameIndex + k;
        if (idx < frames.length) {
          ctx.save();
          ctx.globalAlpha = baseOp / k;
          frameToOffscreen(frames[idx], width, height, nextTint);
          ctx.drawImage(offscreen, 0, 0, targetW, targetH);
          ctx.restore();
        }
      }
    }

    // 3. Active frame
    const active = getActiveFrame();
    if (active) {
      frameToOffscreen(active, width, height, null);
      ctx.drawImage(offscreen, 0, 0, targetW, targetH);
    }

    // 4. Shape / cursor preview overlay
    if (overlayPixels && overlayPixels.length > 0) {
      for (const p of overlayPixels) {
        if (p.x < 0 || p.y < 0 || p.x >= width || p.y >= height) continue;
        if (p.a === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.fillRect(p.x * zoom, p.y * zoom, zoom, zoom);
        } else {
          ctx.fillStyle = `rgba(${p.r}, ${p.g}, ${p.b}, ${p.a / 255})`;
          ctx.fillRect(p.x * zoom, p.y * zoom, zoom, zoom);
        }
      }
    }

    // 5. Pixel grid
    if (state.view.showGrid && zoom >= 4) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < width; x++) {
        const px = Math.floor(x * zoom) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, targetH);
      }
      for (let y = 1; y < height; y++) {
        const py = Math.floor(y * zoom) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(targetW, py);
      }
      ctx.stroke();
    }
  }

  function renderPreview(previewCanvas, frameIndex) {
    const { state } = global.PixArt.State;
    const { width, height, frames } = state.project;
    const frame = frames[frameIndex] || frames[0];
    if (!frame) return;

    let scale = 1;
    if (state.playback.scale === 'fit') {
      const maxDim = Math.max(width, height);
      scale = Math.max(1, Math.floor(144 / maxDim));
    } else {
      scale = parseInt(state.playback.scale, 10) || 1;
    }

    const targetW = width * scale;
    const targetH = height * scale;
    if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
      previewCanvas.width = targetW;
      previewCanvas.height = targetH;
    }

    const ctx = previewCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, targetW, targetH);
    frameToOffscreen(frame, width, height, null);
    ctx.drawImage(offscreen, 0, 0, targetW, targetH);
  }

  function renderFrameThumbnail(thumbCanvas, frame, width, height) {
    thumbCanvas.width = width;
    thumbCanvas.height = height;
    const ctx = thumbCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);
    frameToOffscreen(frame, width, height, null);
    ctx.drawImage(offscreen, 0, 0);
  }

  global.PixArt = global.PixArt || {};
  global.PixArt.Renderer = {
    renderMain,
    renderPreview,
    renderFrameThumbnail
  };
})(window);

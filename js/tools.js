(function (global) {
  'use strict';

  function setPixelRaw(frame, width, height, x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = (y * width + x) * 4;
    frame.data[idx] = r;
    frame.data[idx + 1] = g;
    frame.data[idx + 2] = b;
    frame.data[idx + 3] = a;
  }

  function getPixelRaw(frame, width, height, x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    const idx = (y * width + x) * 4;
    return {
      r: frame.data[idx],
      g: frame.data[idx + 1],
      b: frame.data[idx + 2],
      a: frame.data[idx + 3]
    };
  }

  function expandBrushAndSymmetry(points, width, height, brushSize, symX, symY) {
    const out = [];
    const seen = new Set();
    const halfLow = Math.floor((brushSize - 1) / 2);
    const halfHigh = Math.ceil((brushSize - 1) / 2);

    function addPt(px, py) {
      if (px < 0 || py < 0 || px >= width || py >= height) return;
      const key = py * width + px;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ x: px, y: py });
      }
    }

    for (const p of points) {
      const seeds = [{ x: p.x, y: p.y }];
      if (symX) seeds.push({ x: width - 1 - p.x, y: p.y });
      if (symY) seeds.push({ x: p.x, y: height - 1 - p.y });
      if (symX && symY) seeds.push({ x: width - 1 - p.x, y: height - 1 - p.y });

      for (const s of seeds) {
        for (let dy = -halfLow; dy <= halfHigh; dy++) {
          for (let dx = -halfLow; dx <= halfHigh; dx++) {
            addPt(s.x + dx, s.y + dy);
          }
        }
      }
    }
    return out;
  }

  function bresenhamLine(x0, y0, x1, y1) {
    const pts = [];
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    let sx = x0 < x1 ? 1 : -1;
    let sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      pts.push({ x: x0, y: y0 });
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
    return pts;
  }

  function rectPoints(x0, y0, x1, y1) {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const pts = [];
    for (let x = minX; x <= maxX; x++) {
      pts.push({ x, y: minY });
      if (maxY !== minY) pts.push({ x, y: maxY });
    }
    for (let y = minY + 1; y < maxY; y++) {
      pts.push({ x: minX, y });
      if (maxX !== minX) pts.push({ x: maxX, y });
    }
    return pts;
  }

  function ellipsePoints(x0, y0, x1, y1) {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = (maxX - minX) / 2;
    const ry = (maxY - minY) / 2;

    if (rx < 0.5 && ry < 0.5) return [{ x: minX, y: minY }];
    if (rx < 0.5 || ry < 0.5) return bresenhamLine(minX, minY, maxX, maxY);

    const pts = [];
    const steps = Math.max(16, Math.ceil((rx + ry) * 6));
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      const px = Math.round(cx + Math.cos(angle) * rx);
      const py = Math.round(cy + Math.sin(angle) * ry);
      pts.push({ x: px, y: py });
    }
    return pts;
  }

  function floodFill(frame, width, height, startX, startY, r, g, b, a) {
    const target = getPixelRaw(frame, width, height, startX, startY);
    if (!target) return false;
    if (target.r === r && target.g === g && target.b === b && target.a === a) {
      return false;
    }

    const data = frame.data;
    const stack = [[startX, startY]];
    const visited = new Uint8Array(width * height);

    function matches(x, y) {
      const idx = (y * width + x) * 4;
      return (
        data[idx] === target.r &&
        data[idx + 1] === target.g &&
        data[idx + 2] === target.b &&
        data[idx + 3] === target.a
      );
    }

    while (stack.length > 0) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const vIdx = y * width + x;
      if (visited[vIdx] || !matches(x, y)) continue;

      let left = x;
      while (left > 0 && !visited[y * width + left - 1] && matches(left - 1, y)) {
        left--;
      }
      let right = x;
      while (right < width - 1 && !visited[y * width + right + 1] && matches(right + 1, y)) {
        right++;
      }

      for (let i = left; i <= right; i++) {
        visited[y * width + i] = 1;
        setPixelRaw(frame, width, height, i, y, r, g, b, a);
        if (y > 0 && !visited[(y - 1) * width + i] && matches(i, y - 1)) {
          stack.push([i, y - 1]);
        }
        if (y < height - 1 && !visited[(y + 1) * width + i] && matches(i, y + 1)) {
          stack.push([i, y + 1]);
        }
      }
    }
    return true;
  }

  function nudgeFrame(frame, width, height, dx, dy) {
    const copy = new Uint8ClampedArray(frame.data);
    frame.data.fill(0);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const srcIdx = (y * width + x) * 4;
          const dstIdx = (ny * width + nx) * 4;
          frame.data[dstIdx] = copy[srcIdx];
          frame.data[dstIdx + 1] = copy[srcIdx + 1];
          frame.data[dstIdx + 2] = copy[srcIdx + 2];
          frame.data[dstIdx + 3] = copy[srcIdx + 3];
        }
      }
    }
  }

  function clearFrame(frame) {
    frame.data.fill(0);
  }

  function copyPixel(src, srcIdx, dst, dstIdx) {
    dst[dstIdx] = src[srcIdx];
    dst[dstIdx + 1] = src[srcIdx + 1];
    dst[dstIdx + 2] = src[srcIdx + 2];
    dst[dstIdx + 3] = src[srcIdx + 3];
  }

  function flipFrame(frame, width, height, axis) {
    const copy = new Uint8ClampedArray(frame.data);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = axis === 'h' ? width - 1 - x : x;
        const ny = axis === 'v' ? height - 1 - y : y;
        copyPixel(copy, (y * width + x) * 4, frame.data, (ny * width + nx) * 4);
      }
    }
  }

  function rotateData90(src, width, height, dir) {
    const newW = height;
    const newH = width;
    const dst = new Uint8ClampedArray(newW * newH * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = dir === 'cw' ? height - 1 - y : y;
        const ny = dir === 'cw' ? x : width - 1 - x;
        copyPixel(src, (y * width + x) * 4, dst, (ny * newW + nx) * 4);
      }
    }
    return { data: dst, width: newW, height: newH };
  }

  function rotateTransform(project, activeFrame, dir) {
    const { width, height } = project;
    if (width === height) {
      const rotated = rotateData90(activeFrame.data, width, height, dir);
      activeFrame.data.set(rotated.data);
      return false;
    }

    project.frames.forEach(frame => {
      const rotated = rotateData90(frame.data, width, height, dir);
      frame.data = rotated.data;
    });
    project.width = height;
    project.height = width;
    return true;
  }

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };

    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
    return { h, s, l };
  }

  function hueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    if (s === 0) {
      const v = Math.round(l * 255);
      return { r: v, g: v, b: v };
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
      g: Math.round(hueToRgb(p, q, h) * 255),
      b: Math.round(hueToRgb(p, q, h - 1 / 3) * 255)
    };
  }

  function shiftFrameTone(frame, targetRgb, strength = 1) {
    const t = Math.max(0, Math.min(1, strength));
    if (t === 0) return;
    const targetHsl = rgbToHsl(targetRgb.r, targetRgb.g, targetRgb.b);
    const data = frame.data;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const { l } = rgbToHsl(r, g, b);
      const shifted = hslToRgb(targetHsl.h, targetHsl.s, l);
      data[i] = Math.round(r + (shifted.r - r) * t);
      data[i + 1] = Math.round(g + (shifted.g - g) * t);
      data[i + 2] = Math.round(b + (shifted.b - b) * t);
    }
  }

  function resizeAllFrames(project, newW, newH, mode, anchor) {
    const oldW = project.width;
    const oldH = project.height;
    if (oldW === newW && oldH === newH) return;

    if (mode === 'scale') {
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = oldW;
      srcCanvas.height = oldH;
      const srcCtx = srcCanvas.getContext('2d');

      const dstCanvas = document.createElement('canvas');
      dstCanvas.width = newW;
      dstCanvas.height = newH;
      const dstCtx = dstCanvas.getContext('2d');
      dstCtx.imageSmoothingEnabled = false;

      project.frames.forEach(frame => {
        const img = srcCtx.createImageData(oldW, oldH);
        img.data.set(frame.data);
        srcCtx.putImageData(img, 0, 0);

        dstCtx.clearRect(0, 0, newW, newH);
        dstCtx.drawImage(srcCanvas, 0, 0, newW, newH);
        const scaled = dstCtx.getImageData(0, 0, newW, newH);
        frame.data = new Uint8ClampedArray(scaled.data);
      });
    } else {
      const offsetX = anchor === 'center' ? Math.floor((newW - oldW) / 2) : 0;
      const offsetY = anchor === 'center' ? Math.floor((newH - oldH) / 2) : 0;

      project.frames.forEach(frame => {
        const next = new Uint8ClampedArray(newW * newH * 4);
        for (let y = 0; y < oldH; y++) {
          const ny = y + offsetY;
          if (ny < 0 || ny >= newH) continue;
          for (let x = 0; x < oldW; x++) {
            const nx = x + offsetX;
            if (nx < 0 || nx >= newW) continue;
            const srcIdx = (y * oldW + x) * 4;
            const dstIdx = (ny * newW + nx) * 4;
            next[dstIdx] = frame.data[srcIdx];
            next[dstIdx + 1] = frame.data[srcIdx + 1];
            next[dstIdx + 2] = frame.data[srcIdx + 2];
            next[dstIdx + 3] = frame.data[srcIdx + 3];
          }
        }
        frame.data = next;
      });
    }

    project.width = newW;
    project.height = newH;
  }

  global.PixArt = global.PixArt || {};
  global.PixArt.Tools = {
    setPixelRaw,
    getPixelRaw,
    expandBrushAndSymmetry,
    bresenhamLine,
    rectPoints,
    ellipsePoints,
    floodFill,
    nudgeFrame,
    clearFrame,
    flipFrame,
    rotateTransform,
    shiftFrameTone,
    resizeAllFrames
  };
})(window);

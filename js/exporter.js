(function (global) {
  'use strict';

  function frameToImageData(frame, width, height, ctx) {
    const imgData = ctx.createImageData(width, height);
    imgData.data.set(frame.data);
    return imgData;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportFramePng(frame, width, height, scale, baseName) {
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = width;
    srcCanvas.height = height;
    const srcCtx = srcCanvas.getContext('2d');
    srcCtx.putImageData(frameToImageData(frame, width, height, srcCtx), 0, 0);

    const outScale = Math.max(1, parseInt(scale, 10) || 1);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = width * outScale;
    outCanvas.height = height * outScale;
    const outCtx = outCanvas.getContext('2d');
    outCtx.imageSmoothingEnabled = false;
    outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);
    outCtx.drawImage(srcCanvas, 0, 0, outCanvas.width, outCanvas.height);

    outCanvas.toBlob(blob => {
      if (blob) {
        triggerDownload(blob, `${baseName || 'sprite'}.png`);
      }
    }, 'image/png');
  }

  function exportSpritesheetPng(frames, width, height, baseName) {
    if (!frames || frames.length === 0) return;

    const sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = width * frames.length;
    sheetCanvas.height = height;
    const sheetCtx = sheetCanvas.getContext('2d');
    sheetCtx.imageSmoothingEnabled = false;
    sheetCtx.clearRect(0, 0, sheetCanvas.width, sheetCanvas.height);

    const tmp = document.createElement('canvas');
    tmp.width = width;
    tmp.height = height;
    const tmpCtx = tmp.getContext('2d');

    frames.forEach((frame, i) => {
      tmpCtx.clearRect(0, 0, width, height);
      tmpCtx.putImageData(frameToImageData(frame, width, height, tmpCtx), 0, 0);
      sheetCtx.drawImage(tmp, i * width, 0);
    });

    sheetCanvas.toBlob(blob => {
      if (blob) {
        triggerDownload(blob, `${baseName || 'sprite'}-sheet-${frames.length}f.png`);
      }
    }, 'image/png');
  }

  function importPngFile(file, targetWidth, targetHeight) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
        URL.revokeObjectURL(url);
        resolve(new Uint8ClampedArray(imgData.data));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load PNG image.'));
      };
      img.src = url;
    });
  }

  global.PixArt = global.PixArt || {};
  global.PixArt.Exporter = {
    exportFramePng,
    exportSpritesheetPng,
    importPngFile
  };
})(window);

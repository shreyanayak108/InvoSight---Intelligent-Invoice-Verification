export interface OptimizedImagePayload {
  base64: string;
  mimeType: string;
  originalBytes: number;
  optimizedBytes: number;
  wasResized: boolean;
  processingMs: number;
}

const MAX_DIMENSION = 1800;
const SKIP_RESIZE_BYTES = 450 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Downscales oversized camera/phone invoice photos to a crisp 1800px max dimension
 * so Gemini receives sharp text at a fraction of the network payload size.
 */
export async function prepareImageForExtraction(file: File): Promise<OptimizedImagePayload> {
  const t0 = performance.now();

  if (file.size <= SKIP_RESIZE_BYTES) {
    const base64 = await readFileAsBase64(file);
    return {
      base64,
      mimeType: file.type || 'image/jpeg',
      originalBytes: file.size,
      optimizedBytes: file.size,
      wasResized: false,
      processingMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image preview.'));
      el.src = objectUrl;
    });

    const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
    if (maxSide <= MAX_DIMENSION && file.size <= 900 * 1024) {
      const base64 = await readFileAsBase64(file);
      return {
        base64,
        mimeType: file.type || 'image/jpeg',
        originalBytes: file.size,
        optimizedBytes: file.size,
        wasResized: false,
        processingMs: Math.max(1, Math.round(performance.now() - t0)),
      };
    }

    const scale = Math.min(1, MAX_DIMENSION / maxSide);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const fallback = await readFileAsBase64(file);
      return {
        base64: fallback,
        mimeType: file.type || 'image/jpeg',
        originalBytes: file.size,
        optimizedBytes: file.size,
        wasResized: false,
        processingMs: Math.max(1, Math.round(performance.now() - t0)),
      };
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.87);
    const base64 = dataUrl.split(',')[1] ?? '';
    const optimizedBytes = Math.floor((base64.length * 3) / 4);

    return {
      base64,
      mimeType: 'image/jpeg',
      originalBytes: file.size,
      optimizedBytes,
      wasResized: true,
      processingMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

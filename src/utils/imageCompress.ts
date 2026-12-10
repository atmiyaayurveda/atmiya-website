export interface CompressedImageResult {
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image.'));
    img.src = src;
  });
}

/**
 * Resizes and compresses a product photo so it always fits safely below
 * Firestore's 450 KB product_images document limit while keeping sharp UI quality.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 960,
  maxChars = 380000,
): Promise<CompressedImageResult> {
  const rawUrl = await readAsDataUrl(file);
  const img = await loadImage(rawUrl);

  let width = img.naturalWidth || img.width || 800;
  let height = img.naturalHeight || img.height || 800;

  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image compression.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  const formats: Array<'image/webp' | 'image/jpeg'> = ['image/webp', 'image/jpeg'];
  const qualities = [0.86, 0.76, 0.65, 0.52, 0.4];

  for (const fmt of formats) {
    for (const q of qualities) {
      const candidate = canvas.toDataURL(fmt, q);
      if (candidate.startsWith(`data:${fmt};base64,`) && candidate.length <= maxChars) {
        return { dataUrl: candidate, mimeType: fmt };
      }
    }
  }

  // Final smaller resize pass if image is extraordinarily detailed
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = Math.max(1, Math.round(width * 0.65));
  smallCanvas.height = Math.max(1, Math.round(height * 0.65));
  const smallCtx = smallCanvas.getContext('2d');
  if (smallCtx) {
    smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
    const jpegFallback = smallCanvas.toDataURL('image/jpeg', 0.6);
    if (jpegFallback.length <= maxChars) {
      return { dataUrl: jpegFallback, mimeType: 'image/jpeg' };
    }
  }

  throw new Error('Image is still too large after compression. Please pick a smaller image.');
}

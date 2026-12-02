const DEFAULT_MAX_BYTES = 135_000;

export function compressAvatarFileToDataUrl(
  file: File,
  maxDim = 320,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (.jpg, .png, .webp)'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 10 MB'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let currentMaxDim = maxDim;
        let currentQuality = quality;
        const maxBytes = maxDim <= 400 ? 90_000 : DEFAULT_MAX_BYTES;

        const renderCandidate = (dim: number, q: number): string => {
          const scale = Math.min(1, dim / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) return String(reader.result);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          // Prefer WebP when supported for tighter payload size, fallback to JPEG
          const webpUrl = canvas.toDataURL('image/webp', q);
          if (webpUrl.startsWith('data:image/webp')) {
            return webpUrl;
          }
          return canvas.toDataURL('image/jpeg', q);
        };

        let result = renderCandidate(currentMaxDim, currentQuality);
        let attempts = 0;
        while (result.length > maxBytes && attempts < 4) {
          currentQuality = Math.max(0.52, currentQuality - 0.12);
          if (attempts >= 2) {
            currentMaxDim = Math.max(240, Math.round(currentMaxDim * 0.78));
          }
          result = renderCandidate(currentMaxDim, currentQuality);
          attempts += 1;
        }
        resolve(result);
      };
      img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการอ่านไฟล์'));
    reader.readAsDataURL(file);
  });
}

export function sanitizeAvatarUrlInput(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('/') ||
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

export function sanitizeExternalLinkUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return undefined;
}

export function compactLargeDataUrisForCloud<T>(value: T, maxUriLength = 160_000): T {
  if (typeof value === 'string') {
    if (value.startsWith('data:image/') && value.length > maxUriLength) {
      return '' as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => compactLargeDataUrisForCloud(item, maxUriLength)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = compactLargeDataUrisForCloud(v, maxUriLength);
    }
    return out as T;
  }
  return value;
}

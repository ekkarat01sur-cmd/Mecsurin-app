const MAX_PDF_BYTES = 1_200_000; // 1.2 MB max for client/server synced PDF attachments
const MAX_PDF_DATA_URL_LEN = 1_750_000;

export function isSafeDataPdfUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length > MAX_PDF_DATA_URL_LEN) return false;
  return /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(trimmed);
}

export function sanitizeAttachmentUrl(url?: string | null): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/[\r\n\0]/.test(trimmed)) return undefined;
  if (trimmed.startsWith('data:')) {
    return isSafeDataPdfUrl(trimmed) ? trimmed : undefined;
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('./')) {
    return trimmed.length <= 500 ? trimmed : undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href.length <= 1000 ? parsed.href : undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeCloudAttachmentUrl(url?: string | null): string | undefined {
  const safe = sanitizeAttachmentUrl(url);
  if (!safe) return undefined;
  // Firestore documents stay compact: inline PDFs live in server.ts/local state; HTTPS/relative links sync to Firestore
  if (safe.startsWith('data:')) return undefined;
  return safe.slice(0, 500);
}

export function formatPdfBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function validatePdfFileAndReadDataUrl(
  file: File
): Promise<
  | { ok: true; dataUrl: string; fileName: string; sizeBytes: number }
  | { ok: false; error: string }
> {
  const lowerName = file.name.toLowerCase();
  const isPdfType =
    file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  if (!isPdfType) {
    return { ok: false, error: 'รองรับเฉพาะไฟล์เอกสาร PDF (.pdf) เท่านั้น' };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'ไฟล์ PDF ว่างเปล่า ไม่สามารถแนบได้' };
  }
  if (file.size > MAX_PDF_BYTES) {
    return {
      ok: false,
      error: `ไฟล์มีขนาด ${formatPdfBytesLabel(file.size)} เกินขนาดที่กำหนด (สูงสุด 1.2 MB ต่อไฟล์) กรุณาลดขนาดไฟล์หรือใช้ลิงก์ https://`,
    };
  }

  try {
    const headerBuf = await file.slice(0, 5).arrayBuffer();
    const headerBytes = new Uint8Array(headerBuf);
    // %PDF- signature: 0x25 0x50 0x44 0x46 0x2D
    const hasPdfMagic =
      headerBytes.length >= 5 &&
      headerBytes[0] === 0x25 &&
      headerBytes[1] === 0x50 &&
      headerBytes[2] === 0x44 &&
      headerBytes[3] === 0x46 &&
      headerBytes[4] === 0x2d;
    if (!hasPdfMagic) {
      return {
        ok: false,
        error: 'โครงสร้างไฟล์ไม่ตรงกับมาตรฐาน PDF (%PDF header ไม่ถูกต้อง)',
      };
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('read_failed'));
      reader.readAsDataURL(file);
    });

    if (!isSafeDataPdfUrl(dataUrl)) {
      return { ok: false, error: 'ไม่สามารถเข้ารหัสไฟล์ PDF ได้อย่างปลอดภัย' };
    }

    const cleanFileName =
      file.name
        .replace(/[^\w.\-\u0E00-\u0E7F ]+/g, '_')
        .trim()
        .slice(0, 120) || 'document.pdf';

    return {
      ok: true,
      dataUrl,
      fileName: cleanFileName,
      sizeBytes: file.size,
    };
  } catch {
    return { ok: false, error: 'เกิดข้อผิดพลาดในการอ่านไฟล์ PDF' };
  }
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Maximize2,
  RotateCcw,
  RotateCw,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export type CropAspectPreset = '3:4' | '1:1' | '16:9';

interface PortraitCropperModalProps {
  isOpen: boolean;
  imageSrc: string | null;
  title?: string;
  defaultAspect?: CropAspectPreset;
  onCancel: () => void;
  onApply: (croppedDataUrl: string) => void;
}

const ASPECT_CONFIG: Record<
  CropAspectPreset,
  { label: string; ratio: number; outputWidth: number; outputHeight: number }
> = {
  '3:4': {
    label: '3:4 แนวตั้ง (ทำเนียบผู้บริหาร / บุคลากร)',
    ratio: 3 / 4,
    outputWidth: 540,
    outputHeight: 720,
  },
  '1:1': {
    label: '1:1 สี่เหลี่ยมจัตุรัส (โปรไฟล์ / Avatar)',
    ratio: 1,
    outputWidth: 480,
    outputHeight: 480,
  },
  '16:9': {
    label: '16:9 แนวนอน (ภาพกิจกรรม / ภาพปก)',
    ratio: 16 / 9,
    outputWidth: 960,
    outputHeight: 540,
  },
};

export function PortraitCropperModal({
  isOpen,
  imageSrc,
  title = 'ปรับแต่งและครอบตัดรูปภาพ (Interactive Portrait Cropper)',
  defaultAspect = '3:4',
  onCancel,
  onApply,
}: PortraitCropperModalProps) {
  const [aspect, setAspect] = useState<CropAspectPreset>(defaultAspect);
  const [zoom, setZoom] = useState<number>(1.08);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loadedSrc, setLoadedSrc] = useState<string | null>(imageSrc);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(
    null
  );
  const fileReplaceRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAspect(defaultAspect);
    setZoom(1.08);
    setRotationDeg(0);
    setOffset({ x: 0, y: 0 });
    setLoadedSrc(imageSrc);
    setLoadError(null);
  }, [isOpen, imageSrc, defaultAspect]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previewW = 360;
    const cfg = ASPECT_CONFIG[aspect];
    const previewH = Math.round(previewW / cfg.ratio);
    if (canvas.width !== previewW || canvas.height !== previewH) {
      canvas.width = previewW;
      canvas.height = previewH;
    }

    ctx.clearRect(0, 0, previewW, previewH);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, previewW, previewH);

    const rad = (rotationDeg * Math.PI) / 180;
    const isSwapped = rotationDeg % 180 !== 0;
    const effW = isSwapped ? img.naturalHeight : img.naturalWidth;
    const effH = isSwapped ? img.naturalWidth : img.naturalHeight;
    if (!effW || !effH) return;

    const baseScale = Math.max(previewW / effW, previewH / effH);
    const totalScale = baseScale * zoom;

    ctx.save();
    ctx.translate(previewW / 2 + offset.x, previewH / 2 + offset.y);
    ctx.rotate(rad);
    ctx.scale(totalScale, totalScale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();

    // Subtle rule-of-thirds overlay
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i += 1) {
      const gx = (previewW / 3) * i;
      const gy = (previewH / 3) * i;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, previewH);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(previewW, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, previewW - 2, previewH - 2);
    ctx.restore();
  }, [aspect, zoom, rotationDeg, offset]);

  useEffect(() => {
    if (!isOpen || !loadedSrc) return;
    setLoadError(null);
    const img = new Image();
    if (/^https?:\/\//i.test(loadedSrc)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imgRef.current = img;
      drawCanvas();
    };
    img.onerror = () => {
      imgRef.current = null;
      setLoadError(
        'ไม่สามารถโหลดภาพจากลิงก์นี้เข้าสู่ตัวครอบภาพได้ (ติดสิทธิ์ CORS) กรุณาเลือกไฟล์ภาพจากเครื่องแทน'
      );
    };
    img.src = loadedSrc;
  }, [isOpen, loadedSrc, drawCanvas]);

  useEffect(() => {
    if (!isOpen) return;
    drawCanvas();
  }, [isOpen, drawCanvas]);

  if (!isOpen) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: Math.max(-280, Math.min(280, dragStartRef.current.origX + dx)),
      y: Math.max(-280, Math.min(280, dragStartRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleReset = () => {
    setZoom(1.08);
    setRotationDeg(0);
    setOffset({ x: 0, y: 0 });
  };

  const handleLocalFilePick = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setLoadError('กรุณาเลือกไฟล์รูปภาพเท่านั้น (.jpg, .png, .webp)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLoadedSrc(String(reader.result));
      setZoom(1.08);
      setRotationDeg(0);
      setOffset({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCrop = () => {
    const img = imgRef.current;
    if (!img) {
      setLoadError('ยังไม่มีรูปภาพที่พร้อมบันทึก กรุณาอัปโหลดไฟล์ภาพจากเครื่อง');
      return;
    }
    try {
      const cfg = ASPECT_CONFIG[aspect];
      const previewW = 360;
      const previewH = Math.round(previewW / cfg.ratio);
      const outW = cfg.outputWidth;
      const outH = cfg.outputHeight;
      const outScaleRatio = outW / previewW;

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = outW;
      exportCanvas.height = outH;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) return;

      const rad = (rotationDeg * Math.PI) / 180;
      const isSwapped = rotationDeg % 180 !== 0;
      const effW = isSwapped ? img.naturalHeight : img.naturalWidth;
      const effH = isSwapped ? img.naturalWidth : img.naturalHeight;
      const baseScale = Math.max(previewW / effW, previewH / effH);
      const totalScale = baseScale * zoom * outScaleRatio;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
      ctx.save();
      ctx.translate(
        outW / 2 + offset.x * outScaleRatio,
        outH / 2 + offset.y * outScaleRatio
      );
      ctx.rotate(rad);
      ctx.scale(totalScale, totalScale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();

      const maxDataLen = aspect === '16:9' ? 145_000 : 120_000;
      let q = 0.88;
      let dataUrl = exportCanvas.toDataURL('image/jpeg', q);
      while (dataUrl.length > maxDataLen && q > 0.56) {
        q -= 0.08;
        dataUrl = exportCanvas.toDataURL('image/jpeg', q);
      }
      onApply(dataUrl);
    } catch {
      setLoadError(
        'เบราว์เซอร์ไม่อนุญาตให้ครอบตัดรูปภาพจากลิงก์ภายนอกนี้ กรุณากด "เลือกไฟล์จากเครื่อง" แทน'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="med-hero-surface text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Crop className="w-4 h-4 med-text-accent-soft shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold truncate">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="ปิดหน้าต่างครอบตัดรูปภาพ"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white/90 hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="med-gold-hairline" aria-hidden="true" />

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Aspect Ratio Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['3:4', '1:1', '16:9'] as CropAspectPreset[]).map((presetKey) => (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => {
                    setAspect(presetKey);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    aspect === presetKey
                      ? 'med-submenu-active border-transparent'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {ASPECT_CONFIG[presetKey].label}
                </button>
              ))}
            </div>

            <div>
              <input
                ref={fileReplaceRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleLocalFilePick(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileReplaceRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium med-text-deep bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>เลือกไฟล์ใหม่จากเครื่อง</span>
              </button>
            </div>
          </div>

          {/* Interactive Drag Canvas */}
          <div className="rounded-xl border border-slate-200 bg-slate-900/95 p-4 flex flex-col items-center justify-center gap-2.5">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`max-w-full rounded-lg shadow-lg touch-none ${
                dragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={{ maxHeight: '360px', width: 'auto', height: 'auto' }}
            />
            <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
              <Maximize2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span>คลิกลากหรือใช้นิ้วเลื่อนตำแหน่งใบหน้าให้อยู่ในกรอบเส้นแบ่ง 3 ส่วน</span>
            </div>
          </div>

          {loadError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {loadError}
            </div>
          )}

          {/* Controls: Zoom + Rotate + Reset */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <ZoomOut className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label="ปรับระดับการซูมภาพ"
                className="flex-1 med-accent-input cursor-pointer"
              />
              <ZoomIn className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="text-xs font-mono font-semibold text-slate-700 w-12 text-right tabular-nums shrink-0">
                {zoom.toFixed(2)}x
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setRotationDeg((prev) => (prev + 90) % 360)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>หมุน 90°</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>รีเซ็ต</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={Boolean(loadError)}
            onClick={handleApplyCrop}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ยืนยันและใช้ภาพนี้</span>
          </button>
        </div>
      </div>
    </div>
  );
}

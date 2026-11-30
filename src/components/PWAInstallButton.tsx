import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Laptop,
  Monitor,
  QrCode,
  Share,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { DevicePlatform, usePWAInstall } from '../hooks/usePWAInstall';

type ShortcutTargetId = 'smartphone' | 'tablet' | 'pc' | 'ios' | 'macos';

interface PWAInstallButtonProps {
  variant?: 'bar' | 'footer';
}

const SHORTCUT_TARGETS: Array<{
  id: ShortcutTargetId;
  shortLabel: string;
  title: string;
  subtitle: string;
  icon: typeof Smartphone;
  steps: string[];
}> = [
  {
    id: 'smartphone',
    shortLabel: 'สมาร์ทโฟน',
    title: 'สมาร์ทโฟน (Android / iPhone)',
    subtitle: 'สร้างไอคอนทางลัดบนหน้าจอหลักเพื่อเข้าใช้งานใน 1 แตะ',
    icon: Smartphone,
    steps: [
      'Android (Chrome/Edge): กดปุ่ม “ติดตั้งทันที” ด้านบน หรือแตะ ⋮ มุมขวาบน > “ติดตั้งแอป / เพิ่มไปยังหน้าจอหลัก”',
      'iPhone (Safari): แตะปุ่ม Share ด้านล่าง > เลื่อนลงแล้วเลือก “เพิ่มไปยังหน้าจอโฮม” (Add to Home Screen)',
      'หรือสแกน QR Code ด้านข้างด้วยกล้องมือถือ เพื่อเปิดหน้าเว็บแล้วบันทึกทางลัดทันที',
    ],
  },
  {
    id: 'tablet',
    shortLabel: 'แท็บเล็ต',
    title: 'แท็บเล็ต (iPad / Android Tablet)',
    subtitle: 'แสดงผลเต็มหน้าจอพร้อมใช้งานคู่กับการราวด์วอร์ด',
    icon: Tablet,
    steps: [
      'iPad (Safari): แตะปุ่ม Share (มุมขวาบน) > เลือก “เพิ่มไปยังหน้าจอโฮม” (Add to Home Screen)',
      'Android Tablet (Chrome/Edge): แตะไอคอนติดตั้งบนแถบ URL หรือเมนู ⋮ > “ติดตั้งแอป”',
      'รองรับการหมุนหน้าจอแนวตั้ง-แนวนอน และแคชแนวทาง CPG ไว้เปิดอ่านได้รวดเร็ว',
    ],
  },
  {
    id: 'pc',
    shortLabel: 'PC (Windows)',
    title: 'คอมพิวเตอร์ PC (Windows / Linux)',
    subtitle: 'ปักหมุดที่ Desktop, Taskbar หรือ Start Menu',
    icon: Monitor,
    steps: [
      'แบบที่ 1 (แนะนำ): คลิกปุ่ม “ติดตั้งทันที” ด้านบน หรือคลิกไอคอนติดตั้งที่ด้านขวาของ Address Bar ใน Chrome / Edge',
      'แบบที่ 2 (ไฟล์ทางลัด .url): กดปุ่ม “ดาวน์โหลดทางลัด PC (.url)” แล้วนำไปวางบน Desktop เพื่อดับเบิลคลิกเข้าใช้งานได้ทันที',
      'สามารถคลิกขวาที่ไอคอนแอปที่ติดตั้งแล้วเพื่อเลือกทางลัดด่วนไปหน้า E-Logbook หรือตารางเวรได้',
    ],
  },
  {
    id: 'ios',
    shortLabel: 'iOS / iPadOS',
    title: 'iPhone & iPad (iOS / iPadOS Safari)',
    subtitle: 'สร้าง Web App Shortcut พร้อมไอคอน ศพค.สุรินทร์',
    icon: Smartphone,
    steps: [
      'เปิดพอร์ทัลนี้ผ่านแอป Safari (หากเปิดจาก LINE/Facebook ให้กดเปิดใน Safari ก่อน)',
      'แตะปุ่ม Share (สี่เหลี่ยมมีลูกศรชี้ขึ้น) หรือกดปุ่ม “เปิดเมนู Share” ด้านบน',
      'เลื่อนลงแล้วแตะ “เพิ่มไปยังหน้าจอโฮม” (Add to Home Screen) จากนั้นกด “เพิ่ม” (Add)',
    ],
  },
  {
    id: 'macos',
    shortLabel: 'macOS',
    title: 'เครื่อง Mac (macOS Safari / Chrome / Dock)',
    subtitle: 'เพิ่มลง macOS Dock หรือดาวน์โหลดไฟล์ทางลัด .webloc',
    icon: Laptop,
    steps: [
      'Safari (macOS Sonoma ขึ้นไป): คลิกเมนู File > Add to Dock... เพื่อสร้างแอปไว้ที่ Dock ของ Mac',
      'Chrome / Edge: คลิกปุ่ม “ติดตั้งทันที” ด้านบน หรือไอคอนติดตั้งที่แถบ Address Bar',
      'แบบไฟล์ทางลัด (.webloc): กดปุ่ม “ดาวน์โหลดทางลัด macOS (.webloc)” แล้วลากวางบน Desktop หรือ Dock ด้านขวาได้ทันที',
    ],
  },
];

function mapPlatformToTarget(platform: DevicePlatform): ShortcutTargetId {
  switch (platform) {
    case 'ios':
      return 'ios';
    case 'ipados':
      return 'tablet';
    case 'android_tablet':
      return 'tablet';
    case 'android_phone':
      return 'smartphone';
    case 'macos':
      return 'macos';
    default:
      return 'pc';
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function PWAInstallButton({ variant = 'bar' }: PWAInstallButtonProps) {
  const {
    isInstallable,
    isInstalled,
    platform,
    portalUrl,
    canNativeShare,
    install,
    shareShortcut,
  } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<ShortcutTargetId>('pc');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const detectedTarget = mapPlatformToTarget(platform);

  useEffect(() => {
    setSelectedTarget(detectedTarget);
  }, [detectedTarget]);

  useEffect(() => {
    if (!showGuideModal || !portalUrl) return;
    let active = true;
    void QRCode.toDataURL(portalUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: '#04183B',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [showGuideModal, portalUrl]);

  // Follow PWA guideline: hide install/shortcut prompt when already running in standalone mode (bar variant)
  if (isInstalled && variant === 'bar') {
    return null;
  }

  const handleDownloadWindowsShortcut = () => {
    const targetUrl = portalUrl || window.location.href;
    const content = `[InternetShortcut]\r\nURL=${targetUrl}\r\nIconIndex=0\r\n`;
    triggerFileDownload('ศพค-โรงพยาบาลสุรินทร์.url', content, 'application/internet-shortcut');
    setDownloadNotice('ดาวน์โหลดไฟล์ทางลัด Windows PC (.url) แล้ว สามารถวางบน Desktop เพื่อเปิดใช้งานได้ทันที');
  };

  const handleDownloadMacShortcut = () => {
    const targetUrl = portalUrl || window.location.href;
    const content = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n\t<key>URL</key>\n\t<string>${escapeXml(targetUrl)}</string>\n</dict>\n</plist>\n`;
    triggerFileDownload('ศพค-โรงพยาบาลสุรินทร์.webloc', content, 'application/xml');
    setDownloadNotice('ดาวน์โหลดไฟล์ทางลัด macOS (.webloc) แล้ว สามารถวางบน Desktop หรือลากเข้า Dock ได้ทันที');
  };

  const handleCopyUrl = async () => {
    const targetUrl = portalUrl || window.location.href;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setDownloadNotice(`ลิงก์ทางลัด: ${targetUrl}`);
    }
  };

  const activeGuide =
    SHORTCUT_TARGETS.find((t) => t.id === selectedTarget) ?? SHORTCUT_TARGETS[0];

  return (
    <>
      {variant === 'footer' ? (
        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#7DD3FC] bg-white/10 hover:bg-white/15 border border-sky-300/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>สร้างทางลัด (Shortcut)</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="สร้างทางลัด (Shortcut) บนสมาร์ทโฟน แท็บเล็ต PC iOS และ macOS"
        >
          <BookmarkPlus className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
          <span>สร้างทางลัดทุกอุปกรณ์</span>
        </button>
      )}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/80">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#08347A] text-[#38BDF8] flex items-center justify-center shrink-0">
                  <BookmarkPlus className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="pwa-install-guide-title"
                    className="text-base sm:text-lg font-semibold text-[#04183B] truncate"
                  >
                    สร้างทางลัดเข้าใช้งานด่วน (Shortcut) ทุกอุปกรณ์
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    รองรับสมาร์ทโฟน แท็บเล็ต PC (Windows/Linux) iOS / iPadOS และ macOS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer shrink-0"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              {/* 1-Click Native Install Banner (when Chromium beforeinstallprompt is available) */}
              {isInstallable && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <div className="text-xs text-emerald-950 space-y-0.5">
                    <div className="font-semibold">
                      อุปกรณ์และเบราว์เซอร์นี้พร้อมสร้างทางลัดเป็นแอปได้ทันที (1-Click Install)
                    </div>
                    <div className="text-emerald-800">
                      กดปุ่มด้านขวาเพื่อสร้างไอคอน ศพค.สุรินทร์ บนหน้าจอหลัก / Desktop / Dock
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ติดตั้งเป็นทางลัดทันที</span>
                  </button>
                </div>
              )}

              {/* Quick Actions: Desktop Files (.url / .webloc) + Share + QR for Mobile/Tablet */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-8 rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#04183B]">
                      สร้างและดาวน์โหลดทางลัดทันที (Quick Shortcut Actions)
                    </div>
                    <p className="text-[11px] text-slate-600">
                      เลือกดาวน์โหลดไฟล์ทางลัดสำหรับ PC หรือ macOS หรือคัดลอกลิงก์ / แชร์ไปยังหน้าจอโฮมของมือถือและแท็บเล็ต
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleDownloadWindowsShortcut}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg transition-colors cursor-pointer"
                    >
                      <Monitor className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      <span>ดาวน์โหลดทางลัด PC (.url)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadMacShortcut}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-white bg-[#0E7490] hover:bg-[#0284C7] rounded-lg transition-colors cursor-pointer"
                    >
                      <Laptop className="w-4 h-4 text-sky-100 shrink-0" aria-hidden="true" />
                      <span>ดาวน์โหลดทางลัด macOS (.webloc)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyUrl()}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-[#08347A] bg-white hover:bg-slate-50 border border-sky-200 rounded-lg transition-colors cursor-pointer"
                    >
                      {copiedUrl ? (
                        <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{copiedUrl ? 'คัดลอกลิงก์ทางลัดแล้ว' : 'คัดลอกลิงก์พอร์ทัล'}</span>
                    </button>

                    {canNativeShare ? (
                      <button
                        type="button"
                        onClick={() => void shareShortcut()}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-[#08347A] bg-white hover:bg-slate-50 border border-sky-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <Share className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>เปิดเมนู Share (iOS/Android/Mac)</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] text-slate-600 bg-white/80 border border-slate-200 rounded-lg">
                        <Smartphone className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                        <span>สแกน QR ด้านขวาบนมือถือ/แท็บเล็ต</span>
                      </div>
                    )}
                  </div>

                  {downloadNotice && (
                    <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                      {downloadNotice}
                    </div>
                  )}
                </div>

                {/* Scannable QR Code for Smartphone / Tablet */}
                <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 flex flex-col items-center justify-center text-center space-y-2">
                  <div className="text-[11px] font-semibold text-[#04183B] flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                    <span>QR เปิดบนมือถือ / แท็บเล็ต</span>
                  </div>
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR Code สำหรับเปิดพอร์ทัลบนสมาร์ทโฟนและแท็บเล็ต"
                      className="w-32 h-32 rounded-lg border border-slate-200 p-1 bg-white"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-[11px] text-slate-400">
                      กำลังสร้าง QR...
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500 leading-snug">
                    สแกนด้วยกล้อง iPhone, iPad หรือ Android แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”
                  </p>
                </div>
              </div>

              {/* 5-Platform Interactive Guide Tabs */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                  {SHORTCUT_TARGETS.map((target) => {
                    const Icon = target.icon;
                    const active = selectedTarget === target.id;
                    const isDetected = detectedTarget === target.id;
                    return (
                      <button
                        key={target.id}
                        type="button"
                        onClick={() => setSelectedTarget(target.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#08347A] text-white shadow-xs'
                            : 'text-slate-700 hover:bg-white/80'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{target.shortLabel}</span>
                        {isDetected && (
                          <span
                            className={`text-[10px] font-semibold ${
                              active ? 'text-[#7DD3FC]' : 'text-[#0284C7]'
                            }`}
                          >
                            (เครื่องนี้)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Platform Instructions */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#04183B]">
                        {activeGuide.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {activeGuide.subtitle}
                      </p>
                    </div>
                    {detectedTarget === activeGuide.id && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-sky-50 text-[#0284C7] border border-sky-200 rounded-md shrink-0">
                        อุปกรณ์ปัจจุบัน
                      </span>
                    )}
                  </div>

                  <ol className="space-y-2 text-xs sm:text-sm text-slate-700 pl-5 list-decimal">
                    {activeGuide.steps.map((step) => (
                      <li key={step} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500 truncate font-mono">
                {portalUrl}
              </span>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer shrink-0"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

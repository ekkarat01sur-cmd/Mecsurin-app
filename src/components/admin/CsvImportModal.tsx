import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  buildCsvString,
  CSV_ENTITY_CONFIGS,
  CsvImportMode,
  CsvImportPresetKey,
  downloadSampleCsv,
  mergeImportedItems,
  parseCsvContent,
} from '../../utils/csvImportUtils';

export interface CsvDatasetBinding {
  currentItems: unknown[];
  onSave: (next: unknown[]) => void;
}

interface CsvImportModalProps {
  isOpen: boolean;
  embedded?: boolean;
  onClose: () => void;
  initialPresetKey: CsvImportPresetKey;
  lockedPreset?: boolean;
  datasets: Partial<Record<CsvImportPresetKey, CsvDatasetBinding>>;
  onNotify?: (msg: string) => void;
}

const PRESET_ORDER: CsvImportPresetKey[] = [
  'cohortStudents',
  'clinicalPersonnel',
  'supportStaff',
  'executives',
  'shifts',
  'departments',
  'activityEvents',
  'announcements',
  'exams',
  'rooms',
  'referenceMaterials',
];

export function CsvImportModal({
  isOpen,
  embedded = false,
  onClose,
  initialPresetKey,
  lockedPreset = false,
  datasets,
  onNotify,
}: CsvImportModalProps) {
  const [selectedKey, setSelectedKey] = useState<CsvImportPresetKey>(initialPresetKey);
  const [rawCsvText, setRawCsvText] = useState<string>('');
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<CsvImportMode>('upsert');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedKey(initialPresetKey);
      setRawCsvText('');
      setUploadedFilename(null);
      setImportMode('upsert');
      setShowPasteBox(false);
    }
  }, [isOpen, initialPresetKey]);

  const availableKeys = useMemo(
    () => PRESET_ORDER.filter((k) => Boolean(datasets[k])),
    [datasets]
  );

  const config = CSV_ENTITY_CONFIGS[selectedKey];
  const activeBinding = datasets[selectedKey];

  const parsedResult = useMemo(() => {
    if (!rawCsvText.trim()) {
      return {
        hasContent: false,
        validItems: [] as unknown[],
        errors: [] as string[],
        totalRows: 0,
      };
    }
    const sheet = parseCsvContent(rawCsvText);
    if (sheet.headers.length === 0 || sheet.rows.length === 0) {
      return {
        hasContent: true,
        validItems: [] as unknown[],
        errors: ['ไม่พบข้อมูลแถวในไฟล์ CSV กรุณาตรวจสอบว่าไฟล์มีแถวหัวตารางและข้อมูลอย่างน้อย 1 แถว'],
        totalRows: 0,
      };
    }

    const validItems: unknown[] = [];
    const errors: string[] = [];
    for (const row of sheet.rows) {
      const res = config.parseRow(row.data, row.rowNumber);
      if (res.item !== undefined) {
        validItems.push(res.item);
      } else if (res.error) {
        errors.push(res.error);
      }
    }
    return {
      hasContent: true,
      validItems,
      errors,
      totalRows: sheet.rows.length,
    };
  }, [rawCsvText, config]);

  if (!isOpen) return null;

  const handleSelectPreset = (nextKey: CsvImportPresetKey) => {
    setSelectedKey(nextKey);
    setRawCsvText('');
    setUploadedFilename(null);
    setShowPasteBox(false);
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawCsvText(content);
      setUploadedFilename(file.name);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleLoadSampleIntoEditor = () => {
    const sampleCsv = buildCsvString(config.headers, config.sampleRows);
    setRawCsvText(sampleCsv);
    setUploadedFilename(`${config.sampleFilename} (ตัวอย่างจากระบบ)`);
    setShowPasteBox(true);
  };

  const handleConfirmImport = () => {
    if (!activeBinding || parsedResult.validItems.length === 0) return;

    const { nextItems, addedCount, updatedCount } = mergeImportedItems(
      activeBinding.currentItems,
      parsedResult.validItems,
      config.getId,
      importMode
    );

    activeBinding.onSave(nextItems);
    const modeMsg =
      importMode === 'replace'
        ? `แทนที่ข้อมูลทั้งหมด ${addedCount} รายการ`
        : `เพิ่มใหม่ ${addedCount} รายการ · อัปเดต ${updatedCount} รายการ`;
    onNotify?.(`นำเข้า CSV (${config.label}) สำเร็จ: ${modeMsg}`);
    onClose();
  };

  const cardContent = (
      <div className={embedded ? 'bg-white border med-border-soft rounded-xl w-full flex flex-col overflow-hidden' : 'bg-white border med-border-soft rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden'}>
        {/* Header */}
        <div className="med-modal-header px-5 sm:px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 med-text-accent-soft flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate text-white">
                นำเข้าข้อมูลจากไฟล์ CSV (รายชื่อนักศึกษา · อาจารย์ · บุคลากร · ข้อมูลระบบ)
              </h2>
              <p className="text-xs med-text-accent-soft mt-0.5">
                ดาวน์โหลดไฟล์ CSV ตัวอย่างจากเว็บ กรอกข้อมูลด้วย Excel / Google Sheets แล้วอัปโหลดนำเข้าได้ทันที (รองรับภาษาไทย UTF-8)
              </p>
            </div>
          </div>

          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="med-gold-hairline shrink-0" aria-hidden="true" />

        {/* Dataset Switcher (when multi-dataset) */}
        {!lockedPreset && availableKeys.length > 1 && (
          <div className="px-5 sm:px-6 py-2.5 med-bg-soft border-b med-border-soft flex flex-wrap items-center gap-1.5 shrink-0">
            {availableKeys.map((k) => {
              const cfg = CSV_ENTITY_CONFIGS[k];
              const active = selectedKey === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleSelectPreset(k)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'med-submenu-active'
                      : 'bg-white text-slate-700 border med-border-soft med-hover-soft'
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Step 1: Sample CSV Download & Column Reference */}
          <div className="rounded-xl med-soft-panel p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold med-text-deep">
                  ขั้นตอนที่ 1: ดาวน์โหลดไฟล์ CSV ตัวอย่าง — {config.label}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{config.description}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    downloadSampleCsv(config.sampleFilename, config.headers, config.sampleRows)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ดาวน์โหลด CSV ตัวอย่าง</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadSampleIntoEditor}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold med-text-primary bg-white med-hover-soft border med-border-soft rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ทดลองโหลดตัวอย่าง</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t med-soft-divider">
              <div className="text-[11px] text-slate-600">
                รองรับทั้งหัวคอลัมน์ภาษาอังกฤษและภาษาไทย (ปัจจุบันมีข้อมูลในระบบ{' '}
                <strong className="med-text-deep tabular-nums">
                  {activeBinding?.currentItems.length ?? 0}
                </strong>{' '}
                รายการ)
              </div>
              <button
                type="button"
                onClick={() => setShowSamplePreview((v) => !v)}
                className="text-[11px] font-semibold med-text-primary hover:underline cursor-pointer"
              >
                {showSamplePreview ? 'ซ่อนโครงสร้างคอลัมน์ตัวอย่าง' : 'ดูโครงสร้างคอลัมน์ตัวอย่าง'}
              </button>
            </div>

            {showSamplePreview && (
              <div className="bg-white border med-border-soft rounded-lg p-3 space-y-2">
                <div className="text-[11px] font-semibold text-slate-700">
                  คอลัมน์ที่รองรับในไฟล์ CSV:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  {config.headerHints.map((h) => (
                    <div key={h.key} className="flex items-start gap-1.5 text-slate-600">
                      <code className="font-mono px-1.5 py-0.5 med-bg-soft med-text-deep rounded shrink-0">
                        {h.key}
                      </code>
                      <span>
                        {h.label}
                        {h.required && <span className="text-rose-600 ml-0.5">*</span>}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Upload CSV File or Paste */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold med-text-deep">
                ขั้นตอนที่ 2: เลือกไฟล์ CSV จากเครื่อง (.csv)
              </div>
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="text-[11px] font-semibold med-text-primary hover:underline cursor-pointer"
              >
                {showPasteBox ? 'ซ่อนช่องวางข้อความ CSV' : 'หรือวางข้อความ CSV ด้วยตนเอง'}
              </button>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileUpload(file);
              }}
              className="border-2 border-dashed med-border-soft hover:border-[var(--portal-primary)] bg-slate-50/70 rounded-xl p-5 text-center space-y-2 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleFileUpload(file);
                }}
              />
              <Upload className="w-7 h-7 med-text-primary mx-auto" aria-hidden="true" />
              <div className="text-xs sm:text-sm font-semibold text-slate-800">
                {uploadedFilename
                  ? `ไฟล์ที่เลือก: ${uploadedFilename}`
                  : 'ลากไฟล์ .csv มาวางที่นี่ หรือกดปุ่มเพื่อเลือกไฟล์'}
              </div>
              <div className="text-[11px] text-slate-500">
                บันทึกจาก Excel เป็น CSV UTF-8 (Comma delimited) หรือดาวน์โหลดจาก Google Sheets (File → Download → .csv)
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>เลือกไฟล์ CSV (.csv)</span>
                </button>
              </div>
            </div>

            {showPasteBox && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-slate-600">
                  เนื้อหาไฟล์ CSV (แก้ไขเพิ่มเติมได้โดยตรง):
                </label>
                <textarea
                  rows={5}
                  value={rawCsvText}
                  onChange={(e) => setRawCsvText(e.target.value)}
                  placeholder="studentId,studentName,yearLevel,group..."
                  className="w-full px-3 py-2 text-[11px] font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
            )}
          </div>

          {/* Step 3: Live Validation & Preview */}
          {parsedResult.hasContent && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="text-xs font-bold med-text-deep">
                  ขั้นตอนที่ 3: ตรวจสอบรายการก่อนบันทึก
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    พร้อมนำเข้า {parsedResult.validItems.length} รายการ
                  </span>
                  {parsedResult.errors.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      ข้ามแถวที่ผิดพลาด {parsedResult.errors.length} แถว
                    </span>
                  )}
                </div>
              </div>

              {parsedResult.errors.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1 max-h-28 overflow-y-auto">
                  {parsedResult.errors.slice(0, 8).map((err, idx) => (
                    <div key={`csv-err-${idx}`}>{err}</div>
                  ))}
                  {parsedResult.errors.length > 8 && (
                    <div className="font-semibold">
                      และอีก {parsedResult.errors.length - 8} ข้อผิดพลาด...
                    </div>
                  )}
                </div>
              )}

              {parsedResult.validItems.length > 0 && (
                <>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <th className="py-2 px-3 w-12 text-center">#</th>
                          {config.previewColumns.map((col) => (
                            <th key={col.label} className="py-2 px-3">
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedResult.validItems.slice(0, 12).map((item, idx) => (
                          <tr key={`preview-row-${idx}`} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 text-center text-slate-400 tabular-nums">
                              {idx + 1}
                            </td>
                            {config.previewColumns.map((col) => (
                              <td
                                key={`${idx}-${col.label}`}
                                className="py-2 px-3 text-slate-800 max-w-[220px] truncate"
                              >
                                {col.render(item)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {parsedResult.validItems.length > 12 && (
                      <div className="px-3 py-2 text-[11px] text-slate-500 bg-slate-50 border-t border-slate-200">
                        กำลังแสดงตัวอย่าง 12 รายการแรก จากทั้งหมด {parsedResult.validItems.length}{' '}
                        รายการ
                      </div>
                    )}
                  </div>

                  {/* Import Mode */}
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-700">รูปแบบการนำเข้าข้อมูล:</div>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="csv-import-mode"
                          checked={importMode === 'upsert'}
                          onChange={() => setImportMode('upsert')}
                          className="med-accent-input"
                        />
                        <span>เพิ่มใหม่และอัปเดตรายการที่รหัสซ้ำ (แนะนำ)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="csv-import-mode"
                          checked={importMode === 'skip_duplicates'}
                          onChange={() => setImportMode('skip_duplicates')}
                          className="med-accent-input"
                        />
                        <span>เพิ่มเฉพาะรายการใหม่ (ข้ามรหัสซ้ำ)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-rose-800">
                        <input
                          type="radio"
                          name="csv-import-mode"
                          checked={importMode === 'replace'}
                          onChange={() => setImportMode('replace')}
                          className="med-accent-input"
                        />
                        <span>แทนที่ข้อมูลเดิมทั้งหมดด้วยไฟล์นี้</span>
                      </label>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            ข้อมูลจะถูกบันทึกลงระบบฐานข้อมูลและอัปเดตหน้าเว็บไซต์ทันทีหลังยืนยัน
          </div>
          <div className="flex items-center gap-2">
            {!embedded && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                ยกเลิก
              </button>
            )}
            <button
              type="button"
              disabled={!activeBinding || parsedResult.validItems.length === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary disabled:opacity-45 disabled:cursor-not-allowed rounded-lg cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                ยืนยันนำเข้าข้อมูล ({parsedResult.validItems.length} รายการ)
              </span>
            </button>
          </div>
        </div>
      </div>
  );

  if (embedded) {
    return cardContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="นำเข้าข้อมูลจากไฟล์ CSV"
    >
      {cardContent}
    </div>
  );
}

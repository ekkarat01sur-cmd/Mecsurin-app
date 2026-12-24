import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crop,
  Download,
  FileSpreadsheet,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PRESET_INSTITUTIONAL_IMAGES } from '../../data/initialInstitutionalData';
import { PRESET_MEMBER_PORTRAITS } from '../../data/initialMedicalData';
import {
  CSV_ENTITY_CONFIGS,
  CsvImportPresetKey,
  downloadCsvFile,
  downloadExcelHtmlFile,
  downloadSampleCsv,
} from '../../utils/csvImportUtils';
import {
  sanitizeAttachmentUrl,
  validatePdfFileAndReadDataUrl,
} from '../../utils/attachmentUtils';
import {
  compressAvatarFileToDataUrl,
  sanitizeAvatarUrlInput,
} from '../../utils/imageUtils';
import { ResilientImage } from '../ResilientImage';
import { StudentAvatar } from '../StudentAvatar';
import { CropAspectPreset, PortraitCropperModal } from '../PortraitCropperModal';
import { CsvImportModal } from './CsvImportModal';

export type CrudFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'checkbox'
  | 'date'
  | 'lines'
  | 'image'
  | 'pdf';

export interface CrudFieldOption {
  value: string;
  label: string;
}

export interface CrudFieldDef {
  key: string;
  label: string;
  type: CrudFieldType;
  required?: boolean;
  placeholder?: string;
  options?: CrudFieldOption[];
  min?: number;
  max?: number;
  step?: number;
  colSpan?: 1 | 2;
  readOnlyOnEdit?: boolean;
  imageVariant?: 'portrait' | 'cover';
  attachmentNameKey?: string;
}

export interface CrudFilterTab<T> {
  id: string;
  label: string;
  matches: (item: T) => boolean;
}

export interface CrudExportOptions<T> {
  filenameBase: string;
  sheetTitle: string;
  headers: string[];
  toRow: (item: T, index: number) => string[];
}

export interface AdminEntityCrudListProps<T> {
  title: string;
  subtitle: string;
  items: T[];
  getId: (item: T) => string;
  getTitle: (item: T) => string;
  getMeta: (item: T) => string;
  getBadge?: (item: T) => string;
  getAvatarUrl?: (item: T) => string | undefined;
  getAvatarName?: (item: T) => string;
  fields: CrudFieldDef[];
  createDefaults: () => Record<string, string | number | boolean>;
  toFormValues: (item: T) => Record<string, string | number | boolean>;
  fromFormValues: (
    values: Record<string, string | number | boolean>,
    existing?: T
  ) => T;
  onCreate: (item: T) => void;
  onUpdate: (item: T) => void;
  onDelete: (id: string) => void;
  onBulkDelete?: (ids: string[]) => void;
  filterTabs?: CrudFilterTab<T>[];
  exportOptions?: CrudExportOptions<T>;
  csvImportPreset?: CsvImportPresetKey;
  onBatchReplaceItems?: (next: T[]) => void;
  onNotify?: (msg: string) => void;
}

export function AdminEntityCrudList<T>({
  title,
  subtitle,
  items,
  getId,
  getTitle,
  getMeta,
  getBadge,
  getAvatarUrl,
  getAvatarName,
  fields,
  createDefaults,
  toFormValues,
  fromFormValues,
  onCreate,
  onUpdate,
  onDelete,
  onBulkDelete,
  filterTabs,
  exportOptions,
  csvImportPreset,
  onBatchReplaceItems,
  onNotify,
}: AdminEntityCrudListProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilterTabId, setActiveFilterTabId] = useState<string>(
    filterTabs?.[0]?.id ?? 'all'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exportScope, setExportScope] = useState<'filtered' | 'all' | 'selected'>('filtered');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingItem, setEditingItem] = useState<T | undefined>(undefined);
  const [draft, setDraft] = useState<Record<string, string | number | boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [cropTarget, setCropTarget] = useState<{
    fieldKey: string;
    imageSrc: string;
    aspect: CropAspectPreset;
    label: string;
  } | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const csvConfig = csvImportPreset ? CSV_ENTITY_CONFIGS[csvImportPreset] : undefined;

  const activeFilterTab = useMemo(() => {
    if (!filterTabs || filterTabs.length === 0) return undefined;
    return filterTabs.find((tab) => tab.id === activeFilterTabId) ?? filterTabs[0];
  }, [filterTabs, activeFilterTabId]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (activeFilterTab && !activeFilterTab.matches(item)) {
        return false;
      }
      if (!q) return true;
      return (
        getTitle(item).toLowerCase().includes(q) ||
        getMeta(item).toLowerCase().includes(q) ||
        (getBadge ? getBadge(item).toLowerCase().includes(q) : false)
      );
    });
  }, [items, activeFilterTab, searchQuery, getTitle, getMeta, getBadge]);

  const itemIdSet = useMemo(() => new Set(items.map((item) => getId(item))), [items, getId]);
  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => itemIdSet.has(id)),
    [selectedIds, itemIdSet]
  );
  const selectedSet = useMemo(() => new Set(activeSelectedIds), [activeSelectedIds]);
  const selectionEnabled = Boolean(exportOptions || onBulkDelete);

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const filteredIds = filteredItems.map((item) => getId(item));
    setSelectedIds((prev) => Array.from(new Set([...prev.filter((id) => itemIdSet.has(id)), ...filteredIds])));
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setConfirmBulkDelete(false);
  };

  const handleExport = (format: 'csv' | 'excel') => {
    if (!exportOptions) return;
    let targetItems: T[] = [];
    let scopeSuffix = 'all';
    if (exportScope === 'selected') {
      targetItems = items.filter((item) => selectedSet.has(getId(item)));
      scopeSuffix = 'selected';
      if (targetItems.length === 0) {
        onNotify?.('กรุณาเลือกรายการที่ต้องการ Export อย่างน้อย 1 รายการ');
        return;
      }
    } else if (exportScope === 'filtered') {
      targetItems = filteredItems;
      scopeSuffix = activeFilterTab ? activeFilterTab.id : 'filtered';
      if (targetItems.length === 0) {
        onNotify?.('ไม่มีรายการที่ตรงกับเงื่อนไขสำหรับ Export');
        return;
      }
    } else {
      targetItems = items;
      scopeSuffix = 'all';
      if (targetItems.length === 0) {
        onNotify?.('ไม่มีข้อมูลในระบบสำหรับ Export');
        return;
      }
    }

    const rows = targetItems.map((item, idx) => exportOptions.toRow(item, idx));
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `${exportOptions.filenameBase}-${scopeSuffix}-${dateStamp}.${
      format === 'csv' ? 'csv' : 'xls'
    }`;

    if (format === 'csv') {
      downloadCsvFile(filename, exportOptions.headers, rows);
    } else {
      downloadExcelHtmlFile(
        filename,
        exportOptions.sheetTitle,
        `ส่งออกเมื่อ ${new Date().toLocaleString('th-TH')} · จำนวน ${targetItems.length} รายการ`,
        exportOptions.headers,
        rows
      );
    }
    onNotify?.(`Export ${targetItems.length} รายการเป็นไฟล์ ${filename} เรียบร้อยแล้ว`);
  };

  const openCreateForm = () => {
    setFormError(null);
    setEditingItem(undefined);
    setDraft(createDefaults());
    setFormMode('create');
    setConfirmDeleteId(null);
  };

  const openEditForm = (item: T) => {
    setFormError(null);
    setEditingItem(item);
    setDraft(toFormValues(item));
    setFormMode('edit');
    setConfirmDeleteId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    for (const field of fields) {
      if (field.required && field.type !== 'checkbox') {
        const val = draft[field.key];
        if (val === undefined || val === null || String(val).trim() === '') {
          setFormError(`กรุณาระบุข้อมูล "${field.label}"`);
          return;
        }
      }
      if (field.type === 'image') {
        const raw = String(draft[field.key] ?? '').trim();
        if (raw && !sanitizeAvatarUrlInput(raw)) {
          setFormError(`ลิงก์ "${field.label}" ไม่ถูกต้อง (รองรับ https://, http://, ./, / หรือไฟล์อัปโหลด)`);
          return;
        }
      }
      if (field.type === 'pdf') {
        const raw = String(draft[field.key] ?? '').trim();
        if (raw && !sanitizeAttachmentUrl(raw)) {
          setFormError(`ลิงก์ "${field.label}" ไม่ถูกต้อง (รองรับ https://, http://, ./, / หรือไฟล์ PDF ที่อัปโหลด)`);
          return;
        }
      }
    }
    const built = fromFormValues(draft, editingItem);
    if (formMode === 'create') {
      onCreate(built);
    } else if (formMode === 'edit') {
      onUpdate(built);
    }
    setFormMode('closed');
    setEditingItem(undefined);
  };

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-semibold med-text-deep">
            {title} <span className="font-mono text-xs med-text-primary">({items.length})</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารายการ..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg w-44 sm:w-52"
            />
          </div>
          {csvConfig && onBatchReplaceItems && (
            <>
              <button
                type="button"
                onClick={() => {
                  downloadSampleCsv(
                    csvConfig.sampleFilename,
                    csvConfig.headers,
                    csvConfig.sampleRows
                  );
                  onNotify?.(`ดาวน์โหลดไฟล์ CSV ตัวอย่าง (${csvConfig.sampleFilename}) แล้ว`);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium med-text-deep bg-white med-hover-soft border med-border-soft rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV ตัวอย่าง</span>
              </button>
              <button
                type="button"
                onClick={() => setCsvModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>นำเข้า CSV</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เพิ่มรายการใหม่</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs & Export/Selection Toolbar */}
      {(filterTabs?.length || exportOptions || onBulkDelete) && (
        <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
          {filterTabs && filterTabs.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {filterTabs.map((tab) => {
                const count = items.filter((item) => tab.matches(item)).length;
                const isActive = (activeFilterTab?.id ?? '') === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilterTabId(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'med-btn-primary border-transparent shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {selectionEnabled && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  disabled={filteredItems.length === 0}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  เลือกทั้งหมดที่แสดง ({filteredItems.length})
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  disabled={activeSelectedIds.length === 0}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  ล้างที่เลือก ({activeSelectedIds.length})
                </button>

                {onBulkDelete && activeSelectedIds.length > 0 && (
                  confirmBulkDelete ? (
                    <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                      <button
                        type="button"
                        onClick={() => {
                          onBulkDelete(activeSelectedIds);
                          setSelectedIds([]);
                          setConfirmBulkDelete(false);
                        }}
                        className="px-2 py-0.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded cursor-pointer whitespace-nowrap"
                      >
                        ยืนยันลบ {activeSelectedIds.length} รายการ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmBulkDelete(false)}
                        className="px-2 py-0.5 text-xs text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ลบที่เลือก ({activeSelectedIds.length})</span>
                    </button>
                  )
                )}
              </div>

              {exportOptions && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={exportScope}
                    onChange={(e) =>
                      setExportScope(e.target.value as 'filtered' | 'all' | 'selected')
                    }
                    aria-label="ขอบเขตข้อมูลที่ต้องการ Export"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
                  >
                    <option value="filtered">
                      ชุดที่กรองอยู่ ({filteredItems.length})
                    </option>
                    <option value="all">ทั้งหมด ({items.length})</option>
                    <option value="selected">
                      เฉพาะที่เลือก ({activeSelectedIds.length})
                    </option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleExport('csv')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold med-text-deep bg-white med-hover-soft border med-border-soft rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ดาวน์โหลด CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExport('excel')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export Excel (.xls)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Inline Create / Edit Form */}
      {formMode !== 'closed' && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border-2 med-border-soft rounded-xl p-4 sm:p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div className="text-xs sm:text-sm font-semibold med-text-deep">
              {formMode === 'create'
                ? `เพิ่มข้อมูลใหม่ — ${title}`
                : `แก้ไขข้อมูล — ${editingItem ? getTitle(editingItem) : ''}`}
            </div>
            <button
              type="button"
              onClick={() => {
                setFormMode('closed');
                setEditingItem(undefined);
              }}
              className="text-slate-500 hover:text-slate-900 p-1 rounded cursor-pointer"
              aria-label="ปิดฟอร์ม"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fields.map((field) => {
              const value = draft[field.key];
              const isLocked = formMode === 'edit' && Boolean(field.readOnlyOnEdit);
              const spanClass =
                field.colSpan === 2 ||
                field.type === 'textarea' ||
                field.type === 'lines' ||
                field.type === 'image' ||
                field.type === 'pdf'
                  ? 'sm:col-span-2'
                  : '';

              if (field.type === 'image') {
                const currentUrl = String(value ?? '');
                const isCover = field.imageVariant === 'cover' || field.key === 'imageUrl';
                const previewName =
                  String(
                    draft.title ??
                      draft.name ??
                      draft.fullName ??
                      draft.studentName ??
                      draft.displayName ??
                      ''
                  ) || 'สมาชิก';
                const activePresets = isCover ? PRESET_INSTITUTIONAL_IMAGES : PRESET_MEMBER_PORTRAITS;

                return (
                  <div key={field.key} className={spanClass}>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {field.label}
                    </label>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          {isCover ? (
                            <div className="w-24 h-16 rounded-lg overflow-hidden bg-slate-200 border border-slate-300 shrink-0">
                              {currentUrl.trim() ? (
                                <ResilientImage
                                  src={currentUrl}
                                  alt={previewName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500">
                                  ไม่มีรูปภาพ
                                </div>
                              )}
                            </div>
                          ) : (
                            <StudentAvatar
                              photoUrl={currentUrl}
                              studentName={previewName}
                              size="xl"
                            />
                          )}
                          <div className="text-[11px] text-slate-600">
                            <div className="font-medium text-slate-800 flex items-center gap-1">
                              <Camera className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
                              <span>{isCover ? 'ตัวอย่างภาพกิจกรรม / ภาพปก' : 'ตัวอย่างรูปประจำตัว'}</span>
                            </div>
                            <div className="text-slate-500">
                              อัปโหลดไฟล์ วางลิงก์ URL หรือเลือกรูปมาตรฐาน
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            ref={imageFileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              if (!file.type.startsWith('image/')) {
                                setFormError('กรุณาเลือกไฟล์รูปภาพเท่านั้น (.jpg, .png, .webp)');
                                return;
                              }
                              setFormError(null);
                              const reader = new FileReader();
                              reader.onload = () => {
                                setCropTarget({
                                  fieldKey: field.key,
                                  imageSrc: String(reader.result),
                                  aspect: isCover ? '16:9' : '3:4',
                                  label: field.label,
                                });
                              };
                              reader.onerror = () => {
                                void compressAvatarFileToDataUrl(file, isCover ? 960 : 320, 0.84)
                                  .then((compressed) =>
                                    setDraft((prev) => ({ ...prev, [field.key]: compressed }))
                                  )
                                  .catch((err) =>
                                    setFormError(
                                      err instanceof Error
                                        ? err.message
                                        : 'ไม่สามารถอัปโหลดรูปภาพได้'
                                    )
                                  );
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => imageFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium med-btn-primary rounded-md cursor-pointer"
                          >
                            <Upload className="w-3 h-3" aria-hidden="true" />
                            <span>อัปโหลดและครอบภาพ</span>
                          </button>
                          {currentUrl.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                setCropTarget({
                                  fieldKey: field.key,
                                  imageSrc: currentUrl,
                                  aspect: isCover ? '16:9' : '3:4',
                                  label: field.label,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium med-text-deep bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              <Crop className="w-3 h-3" aria-hidden="true" />
                              <span>ปรับ/ครอบภาพ</span>
                            </button>
                          )}
                          {currentUrl.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({ ...prev, [field.key]: '' }))
                              }
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>ลบรูป</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                          type="text"
                          value={currentUrl}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder="วาง URL รูปภาพ (https://... หรือ ./src/assets/...)"
                          className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-md"
                        />
                        <div className="flex flex-wrap items-center gap-1">
                          {activePresets.map((preset) => (
                            <button
                              key={preset.url}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({ ...prev, [field.key]: preset.url }))
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-md border cursor-pointer ${
                                currentUrl === preset.url
                                  ? 'med-submenu-active border-[var(--portal-primary)]'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="w-4 h-4 rounded-sm object-cover object-top"
                              />
                              <span>{preset.label.replace('แพทย์/นักศึกษา', '')}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              if (field.type === 'pdf') {
                const currentUrl = String(value ?? '');
                const nameKey = field.attachmentNameKey;
                const currentFileName = nameKey ? String(draft[nameKey] ?? '') : '';

                return (
                  <div key={field.key} className={spanClass}>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {field.label}
                    </label>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
                          <Paperclip className="w-3.5 h-3.5 med-text-primary shrink-0" aria-hidden="true" />
                          <span className="truncate font-medium">
                            {currentUrl.trim()
                              ? currentFileName || 'แนบไฟล์ PDF แล้ว'
                              : 'ยังไม่มีเอกสาร PDF แนบ (สูงสุด 1.2 MB)'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium med-btn-primary rounded-md cursor-pointer">
                            <Upload className="w-3 h-3" aria-hidden="true" />
                            <span>อัปโหลด PDF</span>
                            <input
                              type="file"
                              accept="application/pdf,.pdf"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                setFormError(null);
                                const res = await validatePdfFileAndReadDataUrl(file);
                                if (!res.ok) {
                                  setFormError(res.error);
                                  return;
                                }
                                setDraft((prev) => ({
                                  ...prev,
                                  [field.key]: res.dataUrl,
                                  ...(nameKey ? { [nameKey]: res.fileName } : {}),
                                }));
                              }}
                            />
                          </label>
                          {currentUrl.trim() && sanitizeAttachmentUrl(currentUrl) && (
                            <a
                              href={sanitizeAttachmentUrl(currentUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={currentFileName || 'document.pdf'}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium med-text-deep bg-white border med-border-soft med-hover-soft rounded-md"
                            >
                              <Download className="w-3 h-3" aria-hidden="true" />
                              <span>เปิด PDF</span>
                            </a>
                          )}
                          {currentUrl.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [field.key]: '',
                                  ...(nameKey ? { [nameKey]: '' } : {}),
                                }))
                              }
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>ลบไฟล์</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={currentUrl.startsWith('data:') ? '' : currentUrl}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={
                          currentUrl.startsWith('data:')
                            ? 'อัปโหลดไฟล์ PDF แบบฝังแล้ว (หรือวางลิงก์ https://... เพื่อแทนที่)'
                            : 'หรือวางลิงก์เอกสาร PDF (https://...)'
                        }
                        className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                );
              }

              if (field.type === 'checkbox') {
                return (
                  <div key={field.key} className={`flex items-center pt-1 ${spanClass}`}>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [field.key]: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 med-accent-input"
                      />
                      <span>{field.label}</span>
                    </label>
                  </div>
                );
              }

              return (
                <div key={field.key} className={spanClass}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {field.label}
                    {field.required && <span className="text-rose-600 ml-0.5">*</span>}
                  </label>
                  {field.type === 'textarea' || field.type === 'lines' ? (
                    <textarea
                      rows={field.type === 'lines' ? 3 : 2}
                      required={field.required}
                      disabled={isLocked}
                      value={String(value ?? '')}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={
                        field.placeholder ??
                        (field.type === 'lines'
                          ? 'แยกแต่ละรายการด้วยการขึ้นบรรทัดใหม่'
                          : '')
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      required={field.required}
                      disabled={isLocked}
                      value={String(value ?? '')}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                    >
                      {(field.options ?? []).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                      required={field.required}
                      disabled={isLocked}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={value === undefined ? '' : String(value)}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [field.key]:
                            field.type === 'number' ? Number(e.target.value) : e.target.value,
                        }))
                      }
                      placeholder={field.placeholder}
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {formError && (
            <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setFormMode('closed');
                setEditingItem(undefined);
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{formMode === 'create' ? 'สร้างรายการ' : 'บันทึกการแก้ไข'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Items Directory */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="divide-y divide-slate-200 max-h-[380px] overflow-y-auto">
          {filteredItems.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              ไม่พบรายการข้อมูลในหมวดนี้
            </div>
          ) : (
            filteredItems.map((item) => {
              const id = getId(item);
              const badge = getBadge?.(item);
              const isConfirmingDelete = confirmDeleteId === id;
              const isSelected = selectedSet.has(id);

              return (
                <div
                  key={id}
                  className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs transition-colors ${
                    isSelected ? 'med-bg-soft/60' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {selectionEnabled && (
                      <label className="pt-0.5 shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectItem(id)}
                          aria-label={`เลือกรายการ ${getTitle(item)}`}
                          className="w-4 h-4 rounded border-slate-300 med-accent-input cursor-pointer"
                        />
                      </label>
                    )}
                    {getAvatarUrl && (
                      <StudentAvatar
                        photoUrl={getAvatarUrl(item)}
                        studentName={getAvatarName ? getAvatarName(item) : getTitle(item)}
                        size="md"
                      />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {badge && (
                          <span className="font-mono font-semibold med-text-primary">
                            {badge}
                          </span>
                        )}
                        <span className="font-semibold text-slate-900 break-words">
                          {getTitle(item)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 break-words">
                        {getMeta(item)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-text-deep med-bg-soft border med-border-soft hover:opacity-90 rounded-md cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>แก้ไข</span>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          ยืนยันลบ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-xs text-slate-600 bg-white border border-slate-300 rounded-md cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>ลบ</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {csvImportPreset && onBatchReplaceItems && (
        <CsvImportModal
          isOpen={csvModalOpen}
          onClose={() => setCsvModalOpen(false)}
          initialPresetKey={csvImportPreset}
          lockedPreset={true}
          datasets={{
            [csvImportPreset]: {
              currentItems: items,
              onSave: (next: unknown[]) => onBatchReplaceItems(next as T[]),
            },
          }}
          onNotify={onNotify}
        />
      )}

      <PortraitCropperModal
        isOpen={Boolean(cropTarget)}
        imageSrc={cropTarget?.imageSrc ?? null}
        title={cropTarget ? `ปรับแต่งรูปภาพ: ${cropTarget.label}` : undefined}
        defaultAspect={cropTarget?.aspect ?? '3:4'}
        onCancel={() => setCropTarget(null)}
        onApply={(croppedDataUrl) => {
          if (cropTarget) {
            setDraft((prev) => ({ ...prev, [cropTarget.fieldKey]: croppedDataUrl }));
          }
          setCropTarget(null);
        }}
      />
    </div>
  );
}

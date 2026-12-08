import { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Search,
  Settings2,
} from 'lucide-react';
import {
  PortalLanguage,
  PublicDocumentCategory,
  PublicOfficialDocument,
  UserRole,
} from '../types/medicalSchool';
import { sanitizeAttachmentUrl } from '../utils/attachmentUtils';
import { tPortal } from '../utils/i18n';

interface PublicDocumentCenterProps {
  documents: PublicOfficialDocument[];
  role: UserRole;
  isAuthenticated: boolean;
  language: PortalLanguage;
  onIncrementDownload: (docId: string) => void;
  onOpenAdminDocuments?: () => void;
}

const CATEGORIES: Array<'ทั้งหมด' | PublicDocumentCategory> = [
  'ทั้งหมด',
  'คู่มือนักศึกษาแพทย์',
  'ปฏิทินการศึกษา',
  'ระเบียบหอพักและสวัสดิการ',
  'แบบฟอร์มคำร้องราชการ',
];

export function PublicDocumentCenter({
  documents,
  role,
  isAuthenticated,
  language,
  onIncrementDownload,
  onOpenAdminDocuments,
}: PublicDocumentCenterProps) {
  const [selectedCategory, setSelectedCategory] = useState<'ทั้งหมด' | PublicDocumentCategory>('ทั้งหมด');
  const [queryText, setQueryText] = useState('');

  const filteredDocs = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return documents.filter((doc) => {
      const catMatch = selectedCategory === 'ทั้งหมด' || doc.category === selectedCategory;
      const queryMatch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.code.toLowerCase().includes(q) ||
        doc.description.toLowerCase().includes(q) ||
        doc.issuerUnit.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [documents, selectedCategory, queryText]);

  const isAdmin = isAuthenticated && role === 'admin';

  return (
    <section
      id="public-document-center"
      className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6"
      aria-labelledby="doc-center-heading"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-semibold tracking-wider text-[#0284C7]">
            {tPortal('docCenterKicker', language)}
          </div>
          <h2
            id="doc-center-heading"
            className="font-serif text-xl sm:text-2xl font-bold text-[#091E42] text-balance"
          >
            {tPortal('docCenterTitle', language)}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {tPortal('docCenterSubtitle', language)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={language === 'en' ? 'Search forms or codes...' : 'ค้นหาชื่อเอกสาร หรือรหัสแบบฟอร์ม...'}
              className="pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0284C7]/40 w-64"
            />
          </div>
          {isAdmin && onOpenAdminDocuments && (
            <button
              type="button"
              onClick={onOpenAdminDocuments}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>จัดการเอกสารราชการ</span>
            </button>
          )}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit max-w-full overflow-x-auto"
        role="tablist"
        aria-label="หมวดหมู่เอกสารราชการ"
      >
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-[#08347A] shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filteredDocs.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
          ไม่พบเอกสารราชการที่ตรงกับคำค้นหาในหมวดนี้
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDocs.map((doc) => {
            const safeUrl = sanitizeAttachmentUrl(doc.fileUrl);
            return (
              <div
                key={doc.id}
                className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-sky-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                    <span className="font-mono font-semibold text-[#08347A]">{doc.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.yearLabel}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-[#091E42] leading-snug">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {doc.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {doc.issuerUnit} · อัปเดต {doc.updatedAtLabel} · ดาวน์โหลด {doc.downloadCount} ครั้ง
                  </div>
                  {safeUrl ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onIncrementDownload(doc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>เปิดดู PDF</span>
                      </a>
                      <a
                        href={safeUrl}
                        download={doc.fileName}
                        onClick={() => onIncrementDownload(doc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D47A1] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ดาวน์โหลด</span>
                      </a>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      รอลิงก์ไฟล์เอกสาร
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Paperclip,
  Pin,
  Share2,
  X,
} from 'lucide-react';
import { Announcement } from '../types/medicalSchool';
import { sanitizeAttachmentUrl } from '../utils/attachmentUtils';
import { ResilientImage } from './ResilientImage';

interface PublicNewsDetailModalProps {
  announcement: Announcement | null;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export function PublicNewsDetailModal({
  announcement,
  onClose,
  onNotify,
}: PublicNewsDetailModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  if (!announcement) return null;

  const safeAttachmentUrl = sanitizeAttachmentUrl(announcement.attachmentUrl);
  const fullBody = announcement.fullContent?.trim() || announcement.summary;
  const paragraphs = fullBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}?news=${encodeURIComponent(
        announcement.id
      )}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify?.('คัดลอกลิงก์ข่าวประชาสัมพันธ์สำหรับแชร์ต่อเรียบร้อยแล้ว');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      onNotify?.('ไม่สามารถคัดลอกลิงก์ได้อัตโนมัติ กรุณาคัดลอก URL จากแถบด้านบน');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={announcement.title}
    >
      <div className="bg-white rounded-2xl border border-sky-200/80 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-med-fade-up">
        <div className="px-5 sm:px-7 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 min-w-0">
            {announcement.isPinned && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#08347A]">
                <Pin className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                ปักหมุดข่าวสำคัญ
              </span>
            )}
            {announcement.isPinned && <span aria-hidden="true">·</span>}
            {announcement.urgent && (
              <>
                <span className="font-semibold text-rose-700">ประกาศด่วน</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-semibold text-[#0284C7]">{announcement.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{announcement.date}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#08347A] bg-white hover:bg-sky-50 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>คัดลอกลิงก์แล้ว</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                  <span>คัดลอกลิงก์แชร์ข่าว</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดรายละเอียดประกาศ"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <article className="p-5 sm:p-8 overflow-y-auto space-y-6">
          <header className="space-y-3 border-b border-slate-200 pb-5">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#091E42] leading-snug text-balance">
              {announcement.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span>เผยแพร่โดย: {announcement.author}</span>
              {announcement.targetAudience && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>กลุ่มเป้าหมาย: {announcement.targetAudience}</span>
                </>
              )}
            </div>
          </header>

          {announcement.imageUrl && (
            <figure className="space-y-2">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 aspect-[16/9]">
                <ResilientImage
                  src={announcement.imageUrl}
                  alt={announcement.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="text-xs text-slate-500 italic">
                ภาพประกอบข่าวประชาสัมพันธ์ · {announcement.author}
              </figcaption>
            </figure>
          )}

          <div className="space-y-4 max-w-prose text-[15px] text-slate-800 leading-relaxed">
            {paragraphs.map((para, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {para}
              </p>
            ))}
          </div>

          {safeAttachmentUrl && (
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
                <Paperclip className="w-4 h-4 text-[#0284C7] shrink-0" aria-hidden="true" />
                <span className="truncate font-medium">
                  เอกสารแนบ: {announcement.attachmentName || 'เอกสารประกาศทางการ.pdf'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={safeAttachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D47A1] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>เปิดอ่านเอกสารแนบ</span>
                </a>
                <a
                  href={safeAttachmentUrl}
                  download={announcement.attachmentName || 'announcement.pdf'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ดาวน์โหลด</span>
                </a>
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}

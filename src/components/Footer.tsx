import { ExternalLink, Lock, QrCode, ShieldCheck } from 'lucide-react';
import {
  ActiveTab,
  CustomExternalPage,
  CustomNavMenuItem,
  HomeSubSection,
} from '../types/medicalSchool';
import { sanitizeExternalMenuUrl } from '../utils/externalMenuUtils';
import { AgencyLogo } from './AgencyLogo';
import { CustomExternalIcon } from './CustomExternalIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  isAuthenticated?: boolean;
  siteName?: string;
  footerAddress?: string;
  logoUrl?: string;
  customNavMenus?: CustomNavMenuItem[];
  customExternalPages?: CustomExternalPage[];
  onSelectTab: (tab: ActiveTab) => void;
  onSelectHomeSubSection?: (sub: HomeSubSection) => void;
  onOpenCustomPage?: (pageId: string) => void;
  onOpenPdpaCenter?: () => void;
  onOpenDocumentVerify?: () => void;
}

export function Footer({
  isAuthenticated = true,
  siteName = 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
  footerAddress = 'เลขที่ 68 ถนนหลักเมือง ตำบลในเมือง อำเภอเมืองสุรินทร์ จังหวัดสุรินทร์ 32000 · โทรศัพท์ 044-511-006',
  logoUrl,
  customNavMenus = [],
  customExternalPages = [],
  onSelectTab,
  onSelectHomeSubSection,
  onOpenCustomPage,
  onOpenPdpaCenter,
  onOpenDocumentVerify,
}: FooterProps) {
  const activePagesById = new Map(
    customExternalPages.filter((p) => p.isActive).map((p) => [p.id, p])
  );
  const footerExternalMenus = customNavMenus
    .filter((m) => {
      if (!m.isActive || !m.placements.includes('footer')) return false;
      if (m.targetType === 'custom_page') {
        return Boolean(m.customPageId && activePagesById.has(m.customPageId));
      }
      return Boolean(sanitizeExternalMenuUrl(m.externalUrl));
    })
    .sort((a, b) => a.orderIndex - b.orderIndex);

  return (
    <footer className="mt-16 med-footer-surface text-white/85 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="med-gold-hairline w-full" aria-hidden="true" />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-3.5">
          <AgencyLogo size="md" logoUrl={logoUrl} alt={`โลโก้ ${siteName}`} />
          <div className="space-y-1">
            <div className="font-serif text-base font-bold text-white">
              {siteName}
            </div>
            <p className="text-xs text-white/75">
              {footerAddress}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-white/85">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap"
          >
            หน้าหลัก
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('curriculum')}
            className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap"
          >
            หลักสูตรและตารางเวร
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('logbook')}
            className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
          >
            <span>E-Logbook</span>
            {!isAuthenticated && <Lock className="w-3 h-3 text-amber-300" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('assessment')}
            className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
          >
            <span>ประเมินผล OSCE / EPA</span>
            {!isAuthenticated && <Lock className="w-3 h-3 text-amber-300" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('library')}
            className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap"
          >
            คลังแนวทางเวชปฏิบัติ (CPG)
          </button>
          {onSelectHomeSubSection && (
            <>
              <button
                type="button"
                onClick={() => {
                  onSelectTab('overview');
                  onSelectHomeSubSection('documents');
                }}
                className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap"
              >
                เอกสารและแบบฟอร์ม
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTab('overview');
                  onSelectHomeSubSection('contact');
                }}
                className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap"
              >
                ติดต่อและแผนที่
              </button>
            </>
          )}
          {footerExternalMenus.map((menu) => {
            if (menu.targetType === 'custom_page' && menu.customPageId) {
              return (
                <button
                  key={menu.id}
                  type="button"
                  onClick={() => onOpenCustomPage?.(menu.customPageId!)}
                  className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                >
                  <CustomExternalIcon iconKey={menu.iconKey} className="w-3.5 h-3.5 med-text-accent-vivid" />
                  <span>{menu.label}</span>
                </button>
              );
            }
            const safeUrl = sanitizeExternalMenuUrl(menu.externalUrl);
            if (!safeUrl) return null;
            return (
              <a
                key={menu.id}
                href={safeUrl}
                target={menu.openInNewTab !== false ? '_blank' : undefined}
                rel={menu.openInNewTab !== false ? 'noopener noreferrer' : undefined}
                className="med-hover-text-accent-soft transition-colors whitespace-nowrap inline-flex items-center gap-1"
              >
                <CustomExternalIcon iconKey={menu.iconKey} className="w-3.5 h-3.5 med-text-accent-vivid" />
                <span>{menu.label}</span>
                <ExternalLink className="w-3 h-3 opacity-75" aria-hidden="true" />
              </a>
            );
          })}
          {onOpenDocumentVerify && (
            <button
              type="button"
              onClick={onOpenDocumentVerify}
              className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
            >
              <QrCode className="w-3.5 h-3.5 med-text-accent-vivid" aria-hidden="true" />
              <span>ตรวจสอบใบรับรอง (QR Verify)</span>
            </button>
          )}
          {onOpenPdpaCenter && (
            <button
              type="button"
              onClick={onOpenPdpaCenter}
              className="med-hover-text-accent-soft transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5 med-text-accent-vivid" aria-hidden="true" />
              <span>นโยบาย PDPA และความยินยอม</span>
            </button>
          )}
          <PWAInstallButton variant="footer" />
        </div>
      </div>
    </footer>
  );
}


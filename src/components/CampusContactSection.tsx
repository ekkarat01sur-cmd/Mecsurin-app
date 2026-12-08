import {
  Building2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { WFME_ACCREDITATION_METRICS } from '../data/initialMedicalData';
import { OrganizationProfileConfig, PortalLanguage } from '../types/medicalSchool';
import { tPortal } from '../utils/i18n';
import { ResilientImage } from './ResilientImage';

interface CampusContactSectionProps {
  orgProfile: OrganizationProfileConfig;
  footerAddress: string;
  language: PortalLanguage;
  showContact?: boolean;
  showWfmeBenchmarks?: boolean;
}

const DEPARTMENT_CONTACTS = [
  {
    unitTh: 'ฝ่ายบริหารทั่วไปและสารบรรณ ศพค.',
    unitEn: 'General Administration & Registrar',
    locationTh: 'ชั้น 2 อาคารศูนย์แพทยศาสตรศึกษาฯ รพ.สุรินทร์',
    locationEn: '2nd Floor, Surin Hospital MEC Building',
    phone: '044-511-006 ต่อ 2101',
    hours: 'จันทร์–ศุกร์ 08:30–16:30 น.',
    email: 'mec.admin@surinhospital.go.th',
  },
  {
    unitTh: 'ฝ่ายวิชาการ หลักสูตร และการประเมินผล (OSCE / NL)',
    unitEn: 'Academic Affairs, Curriculum & Assessment',
    locationTh: 'ชั้น 3 อาคารศูนย์แพทยศาสตรศึกษาฯ (ใกล้ห้อง Simulation)',
    locationEn: '3rd Floor, MEC Building (Simulation Wing)',
    phone: '044-511-006 ต่อ 2108',
    hours: 'จันทร์–ศุกร์ 08:30–16:30 น.',
    email: 'academic.mec@surinhospital.go.th',
  },
  {
    unitTh: 'งานกิจการนักศึกษา หอพัก และอาจารย์ที่ปรึกษา',
    unitEn: 'Student Welfare, Dormitories & Advising',
    locationTh: 'ชั้น 1 หอพักนักศึกษาแพทย์ อาคาร A–B',
    locationEn: '1st Floor, Medical Student Residence Hall A–B',
    phone: '044-511-006 ต่อ 2115',
    hours: '08:00–20:00 น. (แจ้งเหตุฉุกเฉิน 24 ชม.)',
    email: 'student.mec@surinhospital.go.th',
  },
  {
    unitTh: 'ศูนย์ทักษะทางคลินิก ห้องสมุด และจองห้องประชุม',
    unitEn: 'Clinical Simulation Lab, Library & Room Control',
    locationTh: 'ชั้น 3–4 อาคารศูนย์แพทยศาสตรศึกษาฯ',
    locationEn: '3rd–4th Floor, Surin Hospital MEC Building',
    phone: '044-511-006 ต่อ 2122',
    hours: 'จันทร์–เสาร์ 08:00–20:00 น.',
    email: 'simlab.mec@surinhospital.go.th',
  },
];

export function CampusContactSection({
  orgProfile,
  footerAddress,
  language,
  showContact = true,
  showWfmeBenchmarks = true,
}: CampusContactSectionProps) {
  const simFacilityImg = `${import.meta.env.BASE_URL || './'}assets/aistudio/5B4A4351_5f0d79a4.JPG`;

  return (
    <div className="space-y-8">
      {showWfmeBenchmarks && (
        <section
          className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-5"
          aria-labelledby="wfme-benchmarks-heading"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>{tPortal('wfmeSectionKicker', language)}</span>
              </div>
              <h2
                id="wfme-benchmarks-heading"
                className="font-serif text-xl sm:text-2xl font-bold text-[#091E42] text-balance"
              >
                {tPortal('wfmeSectionTitle', language)}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {tPortal('wfmeSectionSubtitle', language)}
              </p>
            </div>
            <div className="text-xs text-slate-500 shrink-0">
              {orgProfile.parentAffiliation} · ก่อตั้ง พ.ศ. {orgProfile.foundingYearBe}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WFME_ACCREDITATION_METRICS.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 p-4 space-y-2"
              >
                <div className="text-xs font-medium text-slate-600">
                  {language === 'en' ? item.labelEn : item.labelTh}
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-[#08347A] tabular-nums tracking-tight">
                  {item.value}
                </div>
                <div className="text-[11px] font-medium text-[#0284C7]">
                  {language === 'en' ? item.unitEn : item.unitTh}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                  {language === 'en' ? item.benchmarkNoteEn : item.benchmarkNoteTh}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {showContact && (
        <section
          id="campus-contact-section"
          className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6"
          aria-labelledby="campus-contact-heading"
        >
          <div className="space-y-1.5 pb-4 border-b border-slate-200">
            <div className="text-xs font-semibold tracking-wider text-[#0284C7]">
              {tPortal('contactKicker', language)}
            </div>
            <h2
              id="campus-contact-heading"
              className="font-serif text-xl sm:text-2xl font-bold text-[#091E42] text-balance"
            >
              {tPortal('contactTitle', language)}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              {tPortal('contactSubtitle', language)}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between">
              <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                <ResilientImage
                  src={simFacilityImg}
                  alt="อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-sm font-bold text-[#091E42]">
                    {language === 'en' ? orgProfile.institutionNameEn : orgProfile.institutionName}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{footerAddress}</span>
                  </p>
                  <p className="text-xs text-slate-600 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#0284C7] shrink-0" aria-hidden="true" />
                    <span>
                      {language === 'en'
                        ? 'Office Hours: Mon–Fri 08:30–16:30 · Study Rooms & Library until 20:00'
                        : 'เวลาทำการ: จันทร์–ศุกร์ 08:30–16:30 น. · ห้องอ่านหนังสือและ Simulation เปิดถึง 20:00 น.'}
                    </span>
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <a
                    href="https://maps.google.com/?q=Surin+Hospital+68+Lak+Mueang+Rd+Surin+32000"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D47A1] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{language === 'en' ? 'Open Google Maps Directions' : 'เปิดแผนที่นำทาง Google Maps'}</span>
                  </a>
                  <a
                    href="tel:044511006"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>044-511-006</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {DEPARTMENT_CONTACTS.map((dept) => (
                <div
                  key={dept.email}
                  className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
                      <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{language === 'en' ? dept.unitEn : dept.unitTh}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {language === 'en' ? dept.locationEn : dept.locationTh}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-700">
                    <div className="flex items-center gap-2 tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>{dept.phone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>{dept.hours}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <a
                        href={`mailto:${dept.email}`}
                        className="text-[#08347A] hover:underline truncate"
                      >
                        {dept.email}
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

import { PortalLanguage } from '../types/medicalSchool';

export interface BilingualCopy {
  th: string;
  en: string;
}

export const PORTAL_I18N = {
  navOverview: { th: 'หน้าหลัก', en: 'Overview' },
  navCurriculum: { th: 'หลักสูตรและเวร', en: 'Curriculum & Shifts' },
  navLogbook: { th: 'E-Logbook', en: 'E-Logbook' },
  navAssessment: { th: 'ประเมินผล', en: 'Assessment' },
  navLibrary: { th: 'คลังความรู้', en: 'CPG & Library' },
  wfmeSectionKicker: {
    th: 'มาตรฐานสถาบันร่วมผลิตแพทย์ (WFME · สพท.)',
    en: 'WFME & Medical Council Institutional Benchmarks',
  },
  wfmeSectionTitle: {
    th: 'ตัวชี้วัดคุณภาพการศึกษาทางคลินิก โรงพยาบาลสุรินทร์',
    en: 'Clinical Education Quality & Accreditation Benchmarks',
  },
  wfmeSectionSubtitle: {
    th: 'ข้อมูลผลสัมฤทธิ์ทางการศึกษา ความพร้อมของอาจารย์แพทย์ และมาตรฐานหอผู้ป่วยฝึกปฏิบัติเพื่อความโปร่งใสและการตรวจประเมินคุณภาพ',
    en: 'Transparent academic outcomes, faculty-to-student supervision ratio, and accredited clinical training wards aligned with WFME standards.',
  },
  docCenterKicker: {
    th: 'ศูนย์บริการเอกสารราชการและแบบฟอร์มมาตรฐาน',
    en: 'Official Academic Documents & Forms Center',
  },
  docCenterTitle: {
    th: 'ดาวน์โหลดคู่มือ ปฏิทินการศึกษา และแบบฟอร์ม ศศค.',
    en: 'Student Handbooks, Academic Calendars & Official Forms',
  },
  docCenterSubtitle: {
    th: 'เอกสารราชการและแบบฟอร์มประเมินทางคลินิกฉบับล่าสุดสำหรับนักศึกษาแพทย์ อาจารย์แพทย์ และผู้เยี่ยมชมทั่วไป',
    en: 'Latest clinical handbooks, academic rotation calendars, and official hospital evaluation forms ready for preview and download.',
  },
  contactKicker: {
    th: 'ติดต่อศูนย์แพทยศาสตรศึกษาชั้นคลินิกและแผนที่อาคาร',
    en: 'Campus Location & Department Directory',
  },
  contactTitle: {
    th: 'ที่ตั้งอาคาร ศศค. โรงพยาบาลสุรินทร์ และช่องทางติดต่อแยกฝ่าย',
    en: 'Surin Hospital MEC Campus Map & Direct Contacts',
  },
  contactSubtitle: {
    th: 'ติดต่อประสานงานฝ่ายวิชาการ กิจการนักศึกษา หอพักแพทย์ และศูนย์ทักษะทางคลินิกในวัน–เวลาราชการและสายด่วนนอกเวลา',
    en: 'Reach Academic Affairs, Student Welfare & Dormitories, Clinical Simulation Center, and on-call coordinators.',
  },
} as const satisfies Record<string, BilingualCopy>;

export function tPortal(
  key: keyof typeof PORTAL_I18N,
  lang: PortalLanguage
): string {
  return PORTAL_I18N[key][lang];
}

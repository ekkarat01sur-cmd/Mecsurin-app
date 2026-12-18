import {
  ActivityCalendarEvent,
  ActivityGalleryItem,
  ExecutiveLeaderRecord,
  HeroCoverSlide,
  HistoryMilestone,
  OrganizationProfileConfig,
  SupportStaffRecord,
} from '../types/medicalSchool';
import { IMAGE_ASSETS, LEGACY_AI_HERO_IMAGE_PATH } from './initialMedicalData';

const ASSET_BASE = import.meta.env.BASE_URL || './';

export type { HeroCoverSlide };

const ALLOWED_HERO_OBJECT_POSITIONS = new Set([
  'object-center',
  'object-top',
  'object-bottom',
  'object-[center_22%]',
  'object-[center_24%]',
  'object-[center_26%]',
  'object-[center_28%]',
  'object-[center_42%]',
]);

export function normalizeHeroCoverSlides(
  rawSlides: unknown,
  fallbackSlides: HeroCoverSlide[]
): HeroCoverSlide[] {
  if (!Array.isArray(rawSlides) || rawSlides.length === 0) {
    return fallbackSlides.map((s, idx) => ({
      ...s,
      isActive: s.isActive !== false,
      orderIndex: s.orderIndex ?? idx + 1,
    }));
  }

  const normalized: HeroCoverSlide[] = [];
  rawSlides.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as Partial<HeroCoverSlide>;
    const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
    if (!rawUrl) return;
    const url = rawUrl.includes(LEGACY_AI_HERO_IMAGE_PATH)
      ? IMAGE_ASSETS.heroSurinMec
      : rawUrl;
    const pos =
      typeof item.objectPositionClass === 'string' &&
      ALLOWED_HERO_OBJECT_POSITIONS.has(item.objectPositionClass)
        ? item.objectPositionClass
        : 'object-center';
    normalized.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `cover-slide-${idx + 1}`,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim()
          : `ภาพหน้าปกที่ ${idx + 1}`,
      subtitle: typeof item.subtitle === 'string' ? item.subtitle.trim() : '',
      category:
        typeof item.category === 'string' && item.category.trim()
          ? item.category.trim()
          : 'ศศค. รพ.สุรินทร์',
      url,
      objectPositionClass: pos,
      isArchitecturalCutout: Boolean(item.isArchitecturalCutout),
      isActive: item.isActive !== false,
      orderIndex:
        typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex)
          ? item.orderIndex
          : idx + 1,
    });
  });

  if (normalized.length === 0) {
    return fallbackSlides.map((s, idx) => ({
      ...s,
      isActive: s.isActive !== false,
      orderIndex: s.orderIndex ?? idx + 1,
    }));
  }

  return normalized.sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
}

export function normalizeOrgProfile(
  raw: Partial<OrganizationProfileConfig> | null | undefined,
  fallback: OrganizationProfileConfig
): OrganizationProfileConfig {
  if (!raw || typeof raw !== 'object') return fallback;
  const rawHero = typeof raw.heroImageUrl === 'string' ? raw.heroImageUrl.trim() : '';
  const shouldUpgradeHero =
    !rawHero || rawHero.includes(LEGACY_AI_HERO_IMAGE_PATH);

  const normalizedSlides = normalizeHeroCoverSlides(
    raw.heroCoverSlides,
    fallback.heroCoverSlides ?? HERO_COVER_SLIDES
  );
  const firstActiveUrl =
    normalizedSlides.find((s) => s.isActive !== false)?.url ??
    normalizedSlides[0]?.url ??
    fallback.heroImageUrl;

  return {
    ...fallback,
    ...raw,
    institutionName:
      typeof raw.institutionName === 'string' && raw.institutionName.trim()
        ? raw.institutionName
        : fallback.institutionName,
    missions:
      Array.isArray(raw.missions) && raw.missions.length > 0
        ? raw.missions
        : fallback.missions,
    coreValues:
      Array.isArray(raw.coreValues) && raw.coreValues.length > 0
        ? raw.coreValues
        : fallback.coreValues,
    heroImageUrl: shouldUpgradeHero
      ? firstActiveUrl
      : rawHero,
    heroCoverSlides: normalizedSlides,
  };
}

export const INSTITUTIONAL_GALLERY_ASSETS = {
  mecBuildingReal: `${ASSET_BASE}assets/aistudio/______________b7e300a8.png`,
  simUltrasoundBedside: `${ASSET_BASE}assets/aistudio/5B4A4351_5f0d79a4.JPG`,
  simUltrasoundScreen: `${ASSET_BASE}assets/aistudio/5B4A4468_b6759100.JPG`,
  simTraumaTourniquet: `${ASSET_BASE}assets/aistudio/5B4A4241_2374924f.JPG`,
  simTraumaChestLecture: `${ASSET_BASE}assets/aistudio/5B4A4214_52cbb116.JPG`,
  simulationPoster: `${ASSET_BASE}assets/aistudio/_____________________Simulation___________________82a0d832.png`,
  heroModernMec: IMAGE_ASSETS.heroSurinMec,
  heroEducation: `${ASSET_BASE}src/assets/images/hero_medical_education_1795501679957.jpg`,
  heroSurinCampus: `${ASSET_BASE}src/assets/images/hero_surin_mec_1795501695448.jpg`,
  clinicalSim: IMAGE_ASSETS.clinicalSkillsSim,
  wardRound: IMAGE_ASSETS.wardRoundTeaching,
  libraryStudy: IMAGE_ASSETS.medicalLibraryStudy,
  roomGrandConference: `${ASSET_BASE}src/assets/images/room_grand_conference_hall_1796809174510.jpg`,
  roomSeminarSuite: `${ASSET_BASE}src/assets/images/room_seminar_suite_1796809177108.jpg`,
  roomStudyPodA: `${ASSET_BASE}src/assets/images/room_study_pod_alpha_1796809175289.jpg`,
  roomStudyPodB: `${ASSET_BASE}src/assets/images/room_study_pod_beta_1796809175092.jpg`,
  roomOsceSim: `${ASSET_BASE}src/assets/images/room_osce_sim_briefing_1796809175886.jpg`,
} as const;

export const HERO_COVER_SLIDES: HeroCoverSlide[] = [
  {
    id: 'cover-mec-building',
    title: 'อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
    subtitle: 'ศูนย์กลางการเรียนการสอนชั้นคลินิก ห้องสมุด 24 ชั่วโมง และศูนย์สอบมาตรฐาน OSCE',
    category: 'อาคารศูนย์แพทยฯ',
    url: INSTITUTIONAL_GALLERY_ASSETS.mecBuildingReal,
    objectPositionClass: 'object-[center_42%]',
    isArchitecturalCutout: true,
  },
  {
    id: 'cover-sim-ultrasound-team',
    title: 'การฝึกทักษะ Bedside Ultrasound (POCUS & eFAST)',
    subtitle: 'อาจารย์แพทย์กลุ่มงานเวชศาสตร์ฉุกเฉินถ่ายทอดทักษะการตรวจวินิจฉัยข้างเตียงอย่างใกล้ชิด',
    category: 'Simulation Center',
    url: INSTITUTIONAL_GALLERY_ASSETS.simUltrasoundBedside,
    objectPositionClass: 'object-[center_26%]',
  },
  {
    id: 'cover-sim-interactive-screen',
    title: 'การเรียนรู้ด้วยหุ่นจำลองสมรรถนะสูงและจอ Interactive',
    subtitle: 'ประเมินผลภาพอัลตราซาวนด์แบบ Real-time เพื่อเตรียมความพร้อมก่อนขึ้นปฏิบัติงานจริงในหอผู้ป่วย',
    category: 'Smart Sim Lab',
    url: INSTITUTIONAL_GALLERY_ASSETS.simUltrasoundScreen,
    objectPositionClass: 'object-[center_28%]',
  },
  {
    id: 'cover-sim-trauma-bleeding',
    title: 'ฝึกหัตถการห้ามเลือดและกู้ชีพผู้บาดเจ็บฉุกเฉิน (Trauma Skills)',
    subtitle: 'ฝึกปฏิบัติการใช้สายรัดห้ามเลือด Tourniquet และการประเมินบาดแผลฉุกเฉินเป็นรายบุคคล',
    category: 'Trauma Workshop',
    url: INSTITUTIONAL_GALLERY_ASSETS.simTraumaTourniquet,
    objectPositionClass: 'object-[center_22%]',
  },
  {
    id: 'cover-sim-chest-procedure',
    title: 'การสอนหัตถการกู้ชีพทางคลินิกจากกรณีศึกษาสถานการณ์จริง',
    subtitle: 'เชื่อมโยงกรณีศึกษาอุบัติเหตุฉุกเฉินสู่การเตรียมเครื่องมือและการทำหัตถการอย่างเป็นระบบ',
    category: 'Clinical Practice',
    url: INSTITUTIONAL_GALLERY_ASSETS.simTraumaChestLecture,
    objectPositionClass: 'object-[center_24%]',
  },
];

export const PRESET_INSTITUTIONAL_IMAGES: Array<{ label: string; url: string }> = [
  { label: 'อาคารศูนย์แพทยฯ สุรินทร์ (ภาพจริง)', url: INSTITUTIONAL_GALLERY_ASSETS.mecBuildingReal },
  { label: 'สาธิต Ultrasound ข้างเตียง (EM)', url: INSTITUTIONAL_GALLERY_ASSETS.simUltrasoundBedside },
  { label: 'หุ่นฝึก Ultrasound & จอ Interactive', url: INSTITUTIONAL_GALLERY_ASSETS.simUltrasoundScreen },
  { label: 'ฝึกทักษะห้ามเลือด Trauma', url: INSTITUTIONAL_GALLERY_ASSETS.simTraumaTourniquet },
  { label: 'การสอนหัตถการกู้ชีพในห้องฝึก', url: INSTITUTIONAL_GALLERY_ASSETS.simTraumaChestLecture },
  { label: 'โปสเตอร์อบรม Simulation', url: INSTITUTIONAL_GALLERY_ASSETS.simulationPoster },
  { label: 'ห้องสมุดทางการแพทย์', url: INSTITUTIONAL_GALLERY_ASSETS.libraryStudy },
  { label: 'ห้องประชุมใหญ่ (60 ที่นั่ง)', url: INSTITUTIONAL_GALLERY_ASSETS.roomGrandConference },
  { label: 'ห้องสัมมนา 2 ศูนย์แพทยฯ', url: INSTITUTIONAL_GALLERY_ASSETS.roomSeminarSuite },
  { label: 'ห้องติวกลุ่มย่อย Study Pod A', url: INSTITUTIONAL_GALLERY_ASSETS.roomStudyPodA },
  { label: 'ห้องติวกลุ่มย่อย Study Pod B', url: INSTITUTIONAL_GALLERY_ASSETS.roomStudyPodB },
  { label: 'ห้องเตรียมสอบ OSCE / Sim', url: INSTITUTIONAL_GALLERY_ASSETS.roomOsceSim },
];

export const INITIAL_ORG_PROFILE: OrganizationProfileConfig = {
  institutionName: 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
  institutionNameEn: 'Medical Education Center, Surin Hospital (CPIRD)',
  parentAffiliation:
    'สำนักงานบริหารโครงการร่วมผลิตแพทย์เพิ่มเพื่อชาวชนบท (สบพช.) กระทรวงสาธารณสุข ร่วมกับ คณะแพทยศาสตร์ มหาวิทยาลัยขอนแก่น',
  foundingYearBe: 'พ.ศ. 2551',
  historyIntro:
    'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์ จัดตั้งขึ้นภายใต้โครงการร่วมผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD) เพื่อเป็นสถาบันสมทบหลักในการฝึกอบรมนักศึกษาแพทย์ชั้นคลินิก (ชั้นปีที่ 4–6) ในภูมิภาคอีสานใต้ โดยมุ่งผลิตบัณฑิตแพทย์ที่มีสมรรถนะทางคลินิกเป็นเลิศ มีหัวใจความเป็นมนุษย์ และพร้อมปฏิบัติงานดูแลประชาชนในโรงพยาบาลชุมชนและโรงพยาบาลศูนย์อย่างยั่งยืน ปัจจุบันพัฒนาสู่ศูนย์การเรียนรู้สมัยใหม่ครบวงจรทั้งอาคารเรียน หอพักนักศึกษาแพทย์ ห้องสมุด 24 ชั่วโมง และศูนย์ Simulation & OSCE มาตรฐานสากล',
  vision:
    'เป็นศูนย์แพทยศาสตรศึกษาชั้นคลินิกชั้นนำระดับประเทศ ที่ผลิตบัณฑิตแพทย์และพัฒนาบุคลากรทางการแพทย์ด้วยนวัตกรรมการเรียนรู้สมัยใหม่ มีคุณธรรมจริยธรรม และเป็นกำลังสำคัญของระบบสุขภาพชุมชนอีสานใต้ภายในปี 2572',
  missions: [
    'จัดการเรียนการสอนชั้นคลินิก (ชั้นปีที่ 4–6) และการฝึกอบรมแพทย์เพิ่มพูนทักษะ/แพทย์ประจำบ้านให้ได้มาตรฐานแพทยสภาและเกณฑ์ WFME',
    'พัฒนาระบบการเรียนรู้ด้วยสถานการณ์จำลอง (Simulation-Based Learning) และการประเมินสมรรถนะเชิงคลินิก OSCE / EPA อย่างเป็นระบบ',
    'ส่งเสริมการวิจัยทางคลินิก งานวิจัยพัฒนางานประจำ (R2R) และนวัตกรรมสุขภาพที่ตอบสนองปัญหาสาธารณสุขท้องถิ่น',
    'สร้างระบบดูแลสวัสดิการ สุขภาวะ และสภาพแวดล้อมการเรียนรู้ที่ปลอดภัยเกื้อกูลแก่นักศึกษาแพทย์และอาจารย์แพทย์',
  ],
  identity:
    'แพทย์ดีมีวินัย ใฝ่เรียนรู้คู่คุณธรรม เชี่ยวชาญเวชปฏิบัติ รักษ์ถิ่นอีสานใต้',
  motto: 'เรียนรู้ สร้างประสบการณ์ ด้วยคลินิกและนวัตกรรม ก้าวสู่การดูแลผู้ป่วยที่ดียิ่งขึ้น',
  cultureSummary:
    'วัฒนธรรมองค์กรของ ศศค. รพ.สุรินทร์ ยึดหลัก "กัลยาณมิตรทางการแพทย์และมาตรฐานความปลอดภัยผู้ป่วย" อาจารย์แพทย์ แพทย์ประจำบ้าน แพทย์ Intern และนักศึกษาแพทย์ทำงานร่วมกันเป็นทีมสหวิชาชีพ เคารพศักดิ์ศรีความเป็นมนุษย์ และยึดมั่นในระบบป้อนกลับเชิงสร้างสรรค์ (Constructive Feedback)',
  coreValues: [
    {
      id: 'val-s',
      code: 'S',
      title: 'Service Mind & Patient Safety',
      description: 'มีจิตบริการ ยึดผู้ป่วยเป็นศูนย์กลางและมาตรฐานความปลอดภัยสูงสุด',
    },
    {
      id: 'val-u',
      code: 'U',
      title: 'Unity & Mentorship',
      description: 'เกื้อกูลกันแบบพี่สอนน้อง อาจารย์และศิษย์ร่วมทีมดูแลผู้ป่วยอย่างอบอุ่น',
    },
    {
      id: 'val-r',
      code: 'R',
      title: 'Research & Innovation',
      description: 'ใฝ่รู้ พัฒนาองค์ความรู้ R2R และการฝึกหัตถการด้วยเทคโนโลยี Simulation',
    },
    {
      id: 'val-i',
      code: 'I',
      title: 'Integrity & Professionalism',
      description: 'ซื่อสัตย์สุจริต มีวินัย ยึดมั่นจริยธรรมแห่งวิชาชีพเวชกรรม',
    },
    {
      id: 'val-n',
      code: 'N',
      title: 'Network for Rural Health',
      description: 'มุ่งมั่นอุทิศตนเพื่อระบบสุขภาพชุมชนและโรงพยาบาลเครือข่ายจังหวัดสุรินทร์',
    },
  ],
  heroImageUrl: INSTITUTIONAL_GALLERY_ASSETS.heroModernMec,
  heroCoverSlides: HERO_COVER_SLIDES,
};

export const INITIAL_HISTORY_MILESTONES: HistoryMilestone[] = [
  {
    id: 'hm-1',
    yearBe: '2551',
    title: 'ก่อตั้งศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
    description:
      'ลงนามความร่วมมือภายใต้โครงการผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD) กระทรวงสาธารณสุข เพื่อรองรับการผลิตแพทย์ให้จังหวัดสุรินทร์และพื้นที่อีสานใต้',
    highlight: 'ก้าวแรกแห่งการผลิตแพทย์เพื่อท้องถิ่น',
    orderIndex: 1,
  },
  {
    id: 'hm-2',
    yearBe: '2554',
    title: 'เปิดรับนักศึกษาแพทย์ชั้นปีที่ 4 รุ่นแรกเข้าฝึกปฏิบัติคลินิก',
    description:
      'เริ่มจัดการเรียนการสอนเต็มรูปแบบในกลุ่มงานหลัก อายุรศาสตร์ ศัลยศาสตร์ สูติศาสตร์-นรีเวชวิทยา กุมารเวชศาสตร์ และเวชศาสตร์ฉุกเฉิน พร้อมจัดตั้งหอพักนักศึกษาแพทย์',
    highlight: 'นศพ. รุ่นแรกขึ้นวอร์ด รพ.สุรินทร์',
    orderIndex: 2,
  },
  {
    id: 'hm-3',
    yearBe: '2559',
    title: 'ก่อสร้างอาคารศูนย์แพทยศาสตรศึกษาฯ และศูนย์ทักษะทางคลินิก',
    description:
      'เปิดใช้อาคารเรียน 6 ชั้น ห้องบรรยายอัจฉริยะ ห้องสอบ OSCE 12 สถานี และห้องสมุดวิทยาศาสตร์การแพทย์เปิดให้บริการตลอด 24 ชั่วโมง',
    highlight: 'โครงสร้างพื้นฐานมาตรฐานสากล',
    orderIndex: 3,
  },
  {
    id: 'hm-4',
    yearBe: '2564',
    title: 'ยกระดับศูนย์ Simulation Center และผ่านการรับรองมาตรฐานแพทยสภา (WFME)',
    description:
      'ติดตั้งหุ่นจำลองทางการแพทย์สมรรถนะสูง (High-Fidelity Simulation) สำหรับ ACLS, Trauma, OB-GYN และกุมารเวชศาสตร์ พร้อมผ่านการตรวจประเมินสถาบันสมทบระดับดีเยี่ยม',
    highlight: 'มาตรฐานคุณภาพ WFME & Sim Center',
    orderIndex: 4,
  },
  {
    id: 'hm-5',
    yearBe: '2569',
    title: 'ขับเคลื่อนระบบ Smart MEC Digital Portal และเครือข่ายผลิตแพทย์ครบวงจร',
    description:
      'บูรณาการระบบ E-Logbook, QR Bedside Check-in, การประเมินสมรรถนะ EPA & OSCE MPL และฐานข้อมูลบุคลากรคลินิกครบทั้ง นศพ. แพทย์ Intern พี่เลี้ยง และประจำบ้าน',
    highlight: 'Digital Transformation ศศค. รพ.สุรินทร์',
    orderIndex: 5,
  },
];

export const INITIAL_EXECUTIVES: ExecutiveLeaderRecord[] = [
  {
    id: 'exec-1',
    fullName: 'นพ.ชัชวาล ภิรมย์สุรินทร์',
    positionTitle: 'ผู้อำนวยการโรงพยาบาลสุรินทร์',
    roleTier: 'top_executive',
    department: 'ผู้บริหารสูงสุดโรงพยาบาลสุรินทร์',
    qualifications: 'พบ., วว.ศัลยศาสตร์, อว.บริหารงานสาธารณสุข',
    phone: '044-511-001 ต่อ 101',
    email: 'director@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultyMaleSenior,
    bio: 'กำกับดูแลนโยบายโรงพยาบาลศูนย์และการบูรณาการบริการตติยภูมิควบคู่การผลิตแพทย์เพื่อชาวชนบท',
    orderIndex: 1,
  },
  {
    id: 'exec-2',
    fullName: 'นพ.เอกรัตน์ วัฒนสุรินทร์',
    positionTitle: 'ผู้อำนวยการศูนย์แพทยศาสตรศึกษาชั้นคลินิก',
    roleTier: 'director',
    department: 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
    qualifications: 'พบ., วว.อายุรศาสตร์, M.Ed. (Medical Education)',
    phone: '044-511-757 ต่อ 201',
    email: 'ekarat.mec@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultySurgeonMale,
    bio: 'รับผิดชอบการบริหารหลักสูตรแพทยศาสตรบัณฑิตชั้นคลินิก มาตรฐานแพทยสภา และโครงการ CPIRD โรงพยาบาลสุรินทร์',
    orderIndex: 2,
  },
  {
    id: 'exec-3',
    fullName: 'พญ.ศิริพร วงศ์สุวรรณ',
    positionTitle: 'รองผู้อำนวยการฝ่ายวิชาการ หลักสูตร และการประเมินผล',
    roleTier: 'deputy',
    department: 'กลุ่มงานสูติศาสตร์-นรีเวชวิทยา',
    qualifications: 'พบ., วว.สูติศาสตร์-นรีเวชวิทยา',
    phone: '044-511-757 ต่อ 205',
    email: 'siriporn.acad@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultyFemaleSenior,
    bio: 'ดูแลแผนการหมุนเวียนวอร์ด เกณฑ์การตัดเกรด MPL การสอบ OSCE/MEQ และการประเมินสมรรถนะ EPA',
    orderIndex: 3,
  },
  {
    id: 'exec-4',
    fullName: 'นพ.กิตติพงษ์ จันทรา',
    positionTitle: 'รองผู้อำนวยการฝ่ายพัฒนาทักษะคลินิกและ Simulation Center',
    roleTier: 'deputy',
    department: 'กลุ่มงานศัลยศาสตร์',
    qualifications: 'พบ., วว.ศัลยศาสตร์, Trauma Fellowship',
    phone: '044-511-757 ต่อ 208',
    email: 'kittipong.sim@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultyMaleSenior,
    bio: 'บริหารจัดการศูนย์หุ่นจำลองทางการแพทย์ การฝึกปฏิบัติการผ่าตัด/ฉุกเฉิน และพัฒนาทักษะอาจารย์แพทย์',
    orderIndex: 4,
  },
  {
    id: 'exec-5',
    fullName: 'พญ.นภัสสร สุขเจริญ',
    positionTitle: 'รองผู้อำนวยการฝ่ายกิจการนักศึกษา สวัสดิการ และวิจัย R2R',
    roleTier: 'deputy',
    department: 'กลุ่มงานกุมารเวชศาสตร์',
    qualifications: 'พบ., วว.กุมารเวชศาสตร์',
    phone: '044-511-757 ต่อ 212',
    email: 'napassorn.std@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultySpecialistFemale,
    bio: 'ดูแลระบบอาจารย์ที่ปรึกษา หอพักนักศึกษาแพทย์ ทุนสนับสนุนการวิจัย และสุขภาพจิตของนักศึกษาและแพทย์ Intern',
    orderIndex: 5,
  },
  {
    id: 'exec-6',
    fullName: 'นพ.ธีรศักดิ์ พิมพ์พรม',
    positionTitle: 'หัวหน้ากลุ่มงานเวชศาสตร์ฉุกเฉินและกรรมการ ศศค.',
    roleTier: 'department_head',
    department: 'กลุ่มงานเวชศาสตร์ฉุกเฉิน',
    qualifications: 'พบ., วว.เวชศาสตร์ฉุกเฉิน',
    phone: '044-511-757 ต่อ 301',
    email: 'teerasak.er@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultySurgeonMale,
    bio: 'หัวหน้ากลุ่มงานและประธานอนุกรรมการฝึกอบรมหัตถการกู้ชีพฉุกเฉินสำหรับ Extern และแพทย์ Intern',
    orderIndex: 6,
  },
  {
    id: 'exec-7',
    fullName: 'นพ.สมเกียรติ บุญรักษา',
    positionTitle: 'หัวหน้ากลุ่มงานออร์โธปิดิกส์และกรรมการ ศศค.',
    roleTier: 'department_head',
    department: 'กลุ่มงานออร์โธปิดิกส์',
    qualifications: 'พบ., วว.ออร์โธปิดิกส์',
    phone: '044-511-757 ต่อ 309',
    email: 'somkiat.ortho@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultyMaleSenior,
    bio: 'ประสานงานการสอนคลินิกออร์โธปิดิกส์ การเข้าเฝือกและดูแลผู้ป่วยอุบัติเหตุทางกระดูกและข้อ',
    orderIndex: 7,
  },
  {
    id: 'exec-8',
    fullName: 'พญ.อรวรรณ ศิริวัฒน์',
    positionTitle: 'หัวหน้ากลุ่มงานเวชกรรมสังคมและโรงพยาบาลชุมชนเครือข่าย',
    roleTier: 'department_head',
    department: 'กลุ่มงานเวชกรรมสังคม',
    qualifications: 'พบ., วว.เวชศาสตร์ครอบครัว',
    phone: '044-511-757 ต่อ 315',
    email: 'orawan.comm@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.facultyFemaleSenior,
    bio: 'ดูแลผลัดฝึกปฏิบัติงานชุมชน การเยี่ยมบ้าน และความร่วมมือโรงพยาบาลชุมชนเครือข่ายจังหวัดสุรินทร์',
    orderIndex: 8,
  },
];

export const INITIAL_SUPPORT_STAFF: SupportStaffRecord[] = [
  {
    id: 'stf-1',
    staffCode: 'MEC-STF-01',
    fullName: 'คุณวิไลวรรณ สุวรรณศรี',
    positionTitle: 'หัวหน้าสำนักงานศูนย์แพทยศาสตรศึกษาชั้นคลินิก',
    division: 'ฝ่ายบริหารทั่วไป',
    responsibility: 'บริหารงานธุรการ สารบรรณ งบประมาณโครงการ CPIRD และประสานงานผู้บริหารระดับกระทรวง',
    phone: '044-511-757 ต่อ 101',
    email: 'wilaiwan.office@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentFemaleMed2,
    status: 'ปฏิบัติงานปกติ',
  },
  {
    id: 'stf-2',
    staffCode: 'MEC-STF-02',
    fullName: 'คุณกนกวรรณ จันทร์เพ็ญ',
    positionTitle: 'นักวิชาการศึกษาชำนาญการ (ประจำรายวิชาหลัก)',
    division: 'ฝ่ายวิชาการและหลักสูตร',
    responsibility: 'จัดตารางหมุนเวียนกลุ่มงานคลินิก (ปี 4–6) เก็บคะแนนประเมินผล Form A–E และประมวลผลตัดเกรด MPL',
    phone: '044-511-757 ต่อ 104',
    email: 'kanokwan.acad@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentFemaleMed1,
    status: 'ปฏิบัติงานปกติ',
  },
  {
    id: 'stf-3',
    staffCode: 'MEC-STF-03',
    fullName: 'คุณพิชญ์สิริ รัตนชัย',
    positionTitle: 'นักวิชาการศึกษา (งานประเมินผล OSCE และ E-Logbook)',
    division: 'ฝ่ายวิชาการและหลักสูตร',
    responsibility: 'บริหารระบบสอบ OSCE, การออกรหัส QR หอผู้ป่วย ตรวจเช็กโควตาหัตถการ และสรุปผลการศึกษาส่งมหาวิทยาลัยต้นสังกัด',
    phone: '044-511-757 ต่อ 105',
    email: 'pitchsiri.osce@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentFemaleMed2,
    status: 'ปฏิบัติงานปกติ',
  },
  {
    id: 'stf-4',
    staffCode: 'MEC-STF-04',
    fullName: 'คุณณัฐวุฒิ เจริญยิ่ง',
    positionTitle: 'นักเทคโนโลยีการศึกษาและผู้เชี่ยวชาญ Simulation',
    division: 'ฝ่ายเทคโนโลยีการศึกษาและ Simulation',
    responsibility: 'เตรียมหุ่นจำลองทางการแพทย์ (SimMan / SimMom) ระบบภาพและเสียงห้องประชุม และดูแลระบบพอร์ทัลดิจิทัล ศศค.',
    phone: '044-511-757 ต่อ 110',
    email: 'nattawut.sim@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentMaleMed2,
    status: 'ปฏิบัติงานปกติ',
  },
  {
    id: 'stf-5',
    staffCode: 'MEC-STF-05',
    fullName: 'คุณสุรเชษฐ์ บุญมี',
    positionTitle: 'เจ้าพนักงานโสตทัศนศึกษาและดูแลห้องเรียนอัจฉริยะ',
    division: 'ฝ่ายเทคโนโลยีการศึกษาและ Simulation',
    responsibility: 'ดูแลระบบจองห้องเรียน ห้องประชุมออนไลน์ กล้องถ่ายทอดการสอบ OSCE และอุปกรณ์โสตทัศนูปกรณ์ประจำตึก',
    phone: '044-511-757 ต่อ 112',
    email: 'surachet.av@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentMaleExtern,
    status: 'ปฏิบัติงานปกติ',
  },
  {
    id: 'stf-6',
    staffCode: 'MEC-STF-06',
    fullName: 'คุณปิยธิดา มงคลธรรม',
    positionTitle: 'นักทรัพยากรบุคคล (งานกิจการนักศึกษาและแพทย์ Intern)',
    division: 'ฝ่ายกิจการนักศึกษาและหอพัก',
    responsibility: 'ดูแลทะเบียนนักศึกษาแพทย์และแพทย์เพิ่มพูนทักษะ กิจกรรมปฐมนิเทศ ทุนการศึกษา และระบบใบลาปฏิบัติงาน',
    phone: '044-511-757 ต่อ 118',
    email: 'piyathida.hr@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentFemaleMed1,
    status: 'ปฏิบัติงานปกติ',
  },
  {
    id: 'stf-7',
    staffCode: 'MEC-STF-07',
    fullName: 'คุณอภิชาติ พูลสวัสดิ์',
    positionTitle: 'เจ้าหน้าที่บริหารงานทั่วไป (ดูแลหอพักและสวัสดิการ)',
    division: 'ฝ่ายกิจการนักศึกษาและหอพัก',
    responsibility: 'ดูแลความเรียบร้อยหอพักนักศึกษาแพทย์ อาคาร A–B การแจ้งซ่อมบำรุง ระบบรักษาความปลอดภัย และสวัสดิการเวรดึก',
    phone: '044-511-757 ต่อ 120',
    email: 'apichat.dorm@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentMaleMed2,
    status: 'ปฏิบัติงานปกติ',
  },
  {
    id: 'stf-8',
    staffCode: 'MEC-STF-08',
    fullName: 'คุณจารุวรรณ ศรีประเสริฐ',
    positionTitle: 'บรรณารักษ์และเจ้าหน้าที่สนับสนุนการวิจัย R2R',
    division: 'ฝ่ายบริหารทั่วไป',
    responsibility: 'บริหารห้องสมุดทางการแพทย์ 24 ชม. บริการยืม-คืนตำราและชุดอุปกรณ์ตรวจ ประสานงานจริยธรรมการวิจัย (IRB)',
    phone: '044-511-757 ต่อ 124',
    email: 'jaruwan.lib@surinhospital.go.th',
    photoUrl: IMAGE_ASSETS.studentFemaleMed2,
    status: 'ปฏิบัติงานปกติ',
  },
];

export const INITIAL_ACTIVITY_EVENTS: ActivityCalendarEvent[] = [
  {
    id: 'evt-1',
    title: 'โครงการปฏิบัติการพัฒนาการเรียนการสอนด้วย Simulation (Sim Case)',
    category: 'ประชุม/อบรม',
    isoDate: '2026-11-24',
    timeRange: '08:30 - 16:00 น.',
    location: 'ศูนย์ทักษะทางคลินิกและ Simulation ชั้น 3 อาคาร ศศค.',
    organizer: 'ฝ่ายเทคโนโลยีการศึกษาและกลุ่มงานเวชศาสตร์ฉุกเฉิน',
    targetAudience: 'อาจารย์แพทย์, แพทย์ Intern และ นศพ. ปี 5–6',
    description:
      'ฝึกปฏิบัติการออกแบบสถานการณ์จำลองทางการแพทย์ (Advanced Sim Case & Debriefing) สำหรับผู้สอนและแพทย์รุ่นพี่',
    status: 'เปิดรับลงทะเบียน',
  },
  {
    id: 'evt-2',
    title: 'Interdepartmental Grand Round: Complex Sepsis & Septic Shock Management',
    category: 'วิชาการ',
    isoDate: '2026-11-25',
    timeRange: '12:00 - 13:15 น.',
    location: 'ห้องประชุมหลวงสุรินทร์ภักดี อาคาร 100 ปี',
    organizer: 'กลุ่มงานอายุรศาสตร์ ร่วมกับ ICU Med',
    targetAudience: 'นศพ. ปี 4–6, แพทย์ Intern, แพทย์ประจำบ้าน และอาจารย์แพทย์',
    description:
      'นำเสนอกรณีศึกษาผู้ป่วยภาวะติดเชื้อในกระแสเลือดขั้นวิกฤตและการประยุกต์ใช้ CPG ล่าสุดของ รพ.สุรินทร์',
    status: 'กำลังจะมาถึง',
  },
  {
    id: 'evt-3',
    title: 'การสอบประเมินทักษะทางคลินิก OSCE รอบที่ 2 ประจำปีการศึกษา 2569',
    category: 'สอบ/ประเมินผล',
    isoDate: '2026-11-27',
    timeRange: '08:00 - 16:30 น.',
    location: 'ศูนย์สอบ OSCE ชั้น 3 อาคารศูนย์แพทยศาสตรศึกษาฯ',
    organizer: 'งานประเมินผลและมาตรฐานการศึกษา ศศค.',
    targetAudience: 'นักศึกษาแพทย์ชั้นปีที่ 5 และชั้นปีที่ 6 (Extern)',
    description:
      'สอบปฏิบัติการซักประวัติ ตรวจร่างกาย หัตถการพื้นฐาน และการสื่อสารทางคลินิก 10 สถานีมาตรฐาน',
    status: 'เปิดรับลงทะเบียน',
  },
  {
    id: 'evt-4',
    title: 'พิธีรับเสื้อกาวน์สั้นและปฐมนิเทศเตรียมความพร้อมขึ้นวอร์ด นศพ. ชั้นปีที่ 4',
    category: 'พิธีการ/องค์กร',
    isoDate: '2026-11-29',
    timeRange: '09:00 - 12:00 น.',
    location: 'ห้องประชุมใหญ่ ชั้น 5 อาคารศูนย์แพทยศาสตรศึกษาฯ',
    organizer: 'ฝ่ายกิจการนักศึกษาและคณะผู้บริหาร ศศค.',
    targetAudience: 'นักศึกษาแพทย์ชั้นปีที่ 4 และผู้ปกครอง',
    description:
      'พิธีกล่าวคำปฏิญาณแห่งวิชาชีพเวชกรรม มอบเสื้อกาวน์ และรับฟังโอวาทจากผู้อำนวยการ รพ.สุรินทร์ และผู้อำนวยการ ศศค.',
    status: 'กำลังจะมาถึง',
  },
  {
    id: 'evt-5',
    title: 'กิจกรรม "พี่ Intern พบน้อง Extern" เตรียมความพร้อมสู่การเป็นแพทย์เพิ่มพูนทักษะ',
    category: 'กิจการนักศึกษา',
    isoDate: '2026-12-03',
    timeRange: '16:30 - 18:30 น.',
    location: 'ห้องสัมมนา 1 อาคารศูนย์แพทยฯ',
    organizer: 'สโมสรนักศึกษาแพทย์ ศศค. สุรินทร์',
    targetAudience: 'นศพ. ปี 6 (Extern) และแพทย์ Intern ปี 1–2',
    description:
      'แลกเปลี่ยนประสบการณ์การอยู่เวร การใช้ระบบ SBAR Handoff และการบริหารเวลาขณะฝึกปฏิบัติงานใน รพ.ชุมชน',
    status: 'เปิดรับลงทะเบียน',
  },
  {
    id: 'evt-6',
    title: 'ประชุมคณะกรรมการบริหารหลักสูตรและทวนสอบมาตรฐานเกรด MPL ภาคการศึกษาต้น',
    category: 'ประชุม/อบรม',
    isoDate: '2026-12-08',
    timeRange: '13:30 - 16:00 น.',
    location: 'ห้องประชุมคณะกรรมการ ศศค. ชั้น 2',
    organizer: 'ฝ่ายวิชาการและหลักสูตร',
    targetAudience: 'ผู้บริหาร ศศค. หัวหน้ากลุ่มงาน และนักวิชาการประจำรายวิชา',
    description:
      'พิจารณาผลคะแนนการประเมินรายวิชา Form A–E และรับรองเกรดผ่านเกณฑ์ขั้นต่ำ (MPL) ก่อนส่งมหาวิทยาลัยต้นสังกัด',
    status: 'กำลังจะมาถึง',
  },
  {
    id: 'evt-7',
    title: 'หน่วยแพทย์อาสา ศศค. รพ.สุรินทร์ ออกให้บริการตรวจสุขภาพชุมชนอำเภอปราสาท',
    category: 'กิจการนักศึกษา',
    isoDate: '2026-12-12',
    timeRange: '07:30 - 15:00 น.',
    location: 'โรงพยาบาลส่งเสริมสุขภาพตำบลกังแอน อ.ปราสาท จ.สุรินทร์',
    organizer: 'กลุ่มงานเวชกรรมสังคม และชมรมอาสาพัฒนา ศศค.',
    targetAudience: 'อาจารย์แพทย์ แพทย์ประจำบ้าน และ นศพ. ปี 4–6 อาสาสมัคร',
    description:
      'คัดกรองเบาหวาน ความดันโลหิตสูง เยี่ยมบ้านผู้ป่วยติดเตียง และให้ความรู้ด้านสุขศึกษาชุมชนอีสานใต้',
    status: 'เปิดรับลงทะเบียน',
  },
  {
    id: 'evt-8',
    title: 'งานมหกรรมวิชาการ R2R & Medical Student Research Day ประจำปี 2569',
    category: 'วิชาการ',
    isoDate: '2026-12-18',
    timeRange: '08:30 - 16:00 น.',
    location: 'หอประชุมอาคารเฉลิมพระเกียรติ ชั้น 6',
    organizer: 'หน่วยวิจัยและนวัตกรรมทางการแพทย์ รพ.สุรินทร์',
    targetAudience: 'บุคลากรทางการแพทย์ทุกสาขา และนักศึกษาแพทย์ทุกชั้นปี',
    description:
      'ประกวดผลงานวิจัยทางคลินิก R2R Oral Presentation และ E-Poster โดยนักศึกษาแพทย์และแพทย์ Intern',
    status: 'เปิดรับลงทะเบียน',
  },
  {
    id: 'evt-9',
    title: 'Workshop: Point-of-Care Ultrasound (POCUS) & eFAST in Trauma',
    category: 'ประชุม/อบรม',
    isoDate: '2026-11-18',
    timeRange: '13:00 - 16:30 น.',
    location: 'ศูนย์ Simulation ชั้น 3 อาคาร ศศค.',
    organizer: 'กลุ่มงานศัลยศาสตร์และเวชศาสตร์ฉุกเฉิน',
    targetAudience: 'Extern ปี 6 และแพทย์ Intern ปี 1',
    description: 'ฝึกปฏิบัติการใช้เครื่องอัลตราซาวนด์ข้างเตียงเพื่อประเมินภาวะฉุกเฉินทางอายุรกรรมและอุบัติเหตุ',
    status: 'เสร็จสิ้น',
  },
];

export const INITIAL_ACTIVITY_GALLERY: ActivityGalleryItem[] = [
  {
    id: 'gal-1',
    title: 'โครงการพัฒนาการเรียนการสอนด้วย Simulation (POCUS & eFAST) ณ ศศค. รพ.สุรินทร์',
    category: 'อบรม Simulation',
    dateLabel: 'พ.ย. 2569',
    location: 'ศูนย์ Simulation ชั้น 3 อาคาร ศศค. รพ.สุรินทร์',
    caption:
      'อาจารย์แพทย์กลุ่มงานเวชศาสตร์ฉุกเฉินและนักศึกษาแพทย์ร่วมฝึกปฏิบัติการตรวจอัลตราซาวนด์ข้างเตียงและอ่านผลบนจอ Interactive Real-time',
    imageUrl: INSTITUTIONAL_GALLERY_ASSETS.simUltrasoundBedside,
    extraImageUrls: [
      INSTITUTIONAL_GALLERY_ASSETS.simUltrasoundScreen,
      INSTITUTIONAL_GALLERY_ASSETS.simulationPoster,
    ],
    organizerUnit: 'ศูนย์ทักษะทางคลินิกและ Simulation รพ.สุรินทร์',
    featured: true,
  },
  {
    id: 'gal-2',
    title: 'การฝึกปฏิบัติหัตถการห้ามเลือดและกู้ชีพผู้บาดเจ็บฉุกเฉิน (Trauma & Tourniquet)',
    category: 'อบรม Simulation',
    dateLabel: '18 พ.ย. 2569',
    location: 'ห้องฝึกทักษะ Trauma อาคาร ศศค.',
    caption:
      'นักศึกษาแพทย์ชั้นปีที่ 5–6 ฝึกซ้อมการประเมินผู้บาดเจ็บฉุกเฉิน การรัดห้ามเลือด และการจัดเตรียมชุดหัตถการทรวงอกภายใต้การดูแลของอาจารย์แพทย์',
    imageUrl: INSTITUTIONAL_GALLERY_ASSETS.simTraumaTourniquet,
    extraImageUrls: [INSTITUTIONAL_GALLERY_ASSETS.simTraumaChestLecture],
    organizerUnit: 'กลุ่มงานเวชศาสตร์ฉุกเฉินและศัลยศาสตร์',
    featured: true,
  },
  {
    id: 'gal-3',
    title: 'การสอนหัตถการทรวงอกและการเชื่อมโยงกรณีศึกษาอุบัติเหตุฉุกเฉิน',
    category: 'กิจกรรมวิชาการ',
    dateLabel: '15 พ.ย. 2569',
    location: 'ห้องประชุมปฏิบัติการชั้น 4 อาคาร ศศค.',
    caption:
      'อาจารย์แพทย์นำวิเคราะห์กรณีศึกษาผู้ป่วยอุบัติเหตุบนจอภาพ พร้อมสาธิตการเตรียมเครื่องมือหัตถการบนหุ่นจำลองทรวงอกอย่างเป็นขั้นตอน',
    imageUrl: INSTITUTIONAL_GALLERY_ASSETS.simTraumaChestLecture,
    organizerUnit: 'กลุ่มงานศัลยศาสตร์และเวชศาสตร์ฉุกเฉิน',
  },
  {
    id: 'gal-4',
    title: 'การฝึกใช้เครื่องอัลตราซาวนด์จำลองและวิเคราะห์ภาพบนจอ Interactive',
    category: 'อบรม Simulation',
    dateLabel: '12 พ.ย. 2569',
    location: 'ศูนย์ Simulation Center อาคาร ศศค.',
    caption:
      'นักศึกษาแพทย์ฝึกปฏิบัติการสแกนอวัยวะภายในด้วยหุ่นจำลองร่วมกับการประเมินผลแบบ Real-time Debriefing กับอาจารย์ผู้สอน',
    imageUrl: INSTITUTIONAL_GALLERY_ASSETS.simUltrasoundScreen,
    organizerUnit: 'ศูนย์ทักษะทางคลินิกและ Simulation',
  },
  {
    id: 'gal-5',
    title: 'อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
    category: 'ผลงานและรางวัล',
    dateLabel: '5 พ.ย. 2569',
    location: 'อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
    caption:
      'ศูนย์แพทยฯ รพ.สุรินทร์ สถาบันสมทบผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD) ครบวงจรทั้งอาคารเรียน หอพัก ห้องสมุด 24 ชั่วโมง และมาตรฐาน WFME',
    imageUrl: INSTITUTIONAL_GALLERY_ASSETS.mecBuildingReal,
    organizerUnit: 'สำนักงานผู้อำนวยการ ศศค.',
    featured: true,
  },
  {
    id: 'gal-6',
    title: 'ปฐมนิเทศนักศึกษาแพทย์ชั้นปีที่ 4 และกิจกรรมสานสัมพันธ์พี่น้อง CPIRD',
    category: 'บริการชุมชน/ปฐมนิเทศ',
    dateLabel: '28 ต.ค. 2569',
    location: 'หอประชุมใหญ่ ศศค. โรงพยาบาลสุรินทร์',
    caption:
      'ต้อนรับนักศึกษาแพทย์รุ่นใหม่เข้าสู่ครอบครัวโรงพยาบาลสุรินทร์ แนะนำหอพัก การดูแลสุขภาพจิต และระบบอาจารย์ที่ปรึกษา',
    imageUrl: INSTITUTIONAL_GALLERY_ASSETS.heroEducation,
    organizerUnit: 'ฝ่ายกิจการนักศึกษาและสวัสดิการ',
  },
  {
    id: 'gal-7',
    title: 'Journal Club & คลังความรู้ทางคลินิกตลอด 24 ชั่วโมง',
    category: 'กิจกรรมวิชาการ',
    dateLabel: '14 ต.ค. 2569',
    location: 'ห้องสมุดวิทยาศาสตร์การแพทย์ ชั้น 2 ศศค.',
    caption:
      'นักศึกษาแพทย์ค้นคว้างานวิจัยและแนวทางเวชปฏิบัติมาตรฐานเพื่อนำมาอภิปรายแลกเปลี่ยนความรู้ร่วมกับคณาจารย์',
    imageUrl: INSTITUTIONAL_GALLERY_ASSETS.libraryStudy,
    organizerUnit: 'ฝ่ายวิชาการและห้องสมุดการแพทย์',
  },
];

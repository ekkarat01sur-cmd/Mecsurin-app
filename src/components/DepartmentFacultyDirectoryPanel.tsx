import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Lock,
  Mail,
  MapPin,
  Phone,
  Search,
  Settings2,
  Stethoscope,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ClinicalDepartment,
  ClinicalPersonnelRecord,
  UserRole,
} from '../types/medicalSchool';
import { CsvImportPresetKey } from '../utils/csvImportUtils';
import { StudentAvatar } from './StudentAvatar';

interface DepartmentFacultyDirectoryPanelProps {
  role: UserRole;
  isAuthenticated?: boolean;
  personnel: ClinicalPersonnelRecord[];
  departments: ClinicalDepartment[];
  onOpenAdminSection?: (domain: string, subEntity: string) => void;
  onOpenCsvImport?: (presetKey?: CsvImportPresetKey) => void;
  onSubmitLogbookToDoctor?: (doctor: ClinicalPersonnelRecord) => void;
  onRequireLogin?: () => void;
}

interface DepartmentFacultyGroup {
  departmentName: string;
  deptMeta?: ClinicalDepartment;
  doctors: ClinicalPersonnelRecord[];
}

function statusTextTone(status: ClinicalPersonnelRecord['status']): string {
  if (status === 'ปฏิบัติงานปกติ') return 'text-emerald-700 font-semibold';
  if (status === 'ออกตรวจ OPD / OR') return 'med-text-accent font-semibold';
  if (status === 'หมุนเวียน รพ.ชุมชน') return 'text-amber-700 font-semibold';
  return 'text-slate-600 font-medium';
}

export function DepartmentFacultyDirectoryPanel({
  role,
  isAuthenticated = true,
  personnel,
  departments,
  onOpenAdminSection,
  onOpenCsvImport,
  onSubmitLogbookToDoctor,
  onRequireLogin,
}: DepartmentFacultyDirectoryPanelProps) {
  const [selectedDept, setSelectedDept] = useState<string>('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<ClinicalPersonnelRecord | null>(null);

  const facultyList = useMemo(
    () => personnel.filter((p) => p.category === 'preceptor'),
    [personnel]
  );

  const deptMetaMap = useMemo(() => {
    const map = new Map<string, ClinicalDepartment>();
    departments.forEach((d) => map.set(d.nameTh, d));
    return map;
  }, [departments]);

  const orderedDepartmentNames = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    departments.forEach((d) => {
      if (!seen.has(d.nameTh)) {
        seen.add(d.nameTh);
        list.push(d.nameTh);
      }
    });
    facultyList.forEach((doc) => {
      if (!seen.has(doc.department)) {
        seen.add(doc.department);
        list.push(doc.department);
      }
    });
    return list;
  }, [departments, facultyList]);

  const countByDepartment = useMemo(() => {
    const counts = new Map<string, number>();
    facultyList.forEach((doc) => {
      counts.set(doc.department, (counts.get(doc.department) ?? 0) + 1);
    });
    return counts;
  }, [facultyList]);

  const groupedFaculty = useMemo<DepartmentFacultyGroup[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups: DepartmentFacultyGroup[] = [];

    for (const deptName of orderedDepartmentNames) {
      if (selectedDept !== 'ทั้งหมด' && deptName !== selectedDept) {
        continue;
      }
      const docs = facultyList.filter((doc) => {
        if (doc.department !== deptName) return false;
        if (!q) return true;
        return (
          doc.fullName.toLowerCase().includes(q) ||
          doc.department.toLowerCase().includes(q) ||
          doc.institutionOrBoard.toLowerCase().includes(q) ||
          doc.currentWard.toLowerCase().includes(q) ||
          doc.medicalLicenseNo.toLowerCase().includes(q) ||
          doc.supervisingNote.toLowerCase().includes(q) ||
          (doc.clinicSchedule && doc.clinicSchedule.toLowerCase().includes(q)) ||
          (doc.advisoryTopics &&
            doc.advisoryTopics.some((t) => t.toLowerCase().includes(q)))
        );
      });

      if (docs.length > 0) {
        groups.push({
          departmentName: deptName,
          deptMeta: deptMetaMap.get(deptName),
          doctors: docs,
        });
      }
    }

    return groups;
  }, [orderedDepartmentNames, selectedDept, facultyList, searchQuery, deptMetaMap]);

  const totalMatchedDoctors = useMemo(
    () => groupedFaculty.reduce((sum, g) => sum + g.doctors.length, 0),
    [groupedFaculty]
  );

  const isAdmin = isAuthenticated && role === 'admin';

  return (
    <section
      id="home-section-faculty"
      className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6 animate-med-fade-up"
    >
      {/* Header Band */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b med-soft-divider">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl med-hero-surface med-text-accent-soft flex items-center justify-center shrink-0 shadow-xs">
            <Stethoscope className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold med-text-accent">
              <span>คณาจารย์แพทย์ประจำศูนย์แพทยศาสตรศึกษาชั้นคลินิก</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{orderedDepartmentNames.length} กลุ่มงานคลินิก</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{facultyList.length} ท่าน</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold med-text-deep mt-0.5">
              ทำเนียบอาจารย์แพทย์แต่ละสาขา แยกตามกลุ่มงาน
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              แสดงรายชื่อ รูปถ่ายประจำตัว วุฒิบัตรความเชี่ยวชาญเฉพาะทาง เลขที่ใบประกอบวิชาชีพ และหอผู้ป่วยที่รับผิดชอบ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && onOpenCsvImport && (
            <button
              type="button"
              onClick={() => onOpenCsvImport('clinicalPersonnel')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium med-soft-chip border rounded-lg hover:brightness-95 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>นำเข้า CSV อาจารย์</span>
            </button>
          )}
          {isAdmin && onOpenAdminSection && (
            <button
              type="button"
              onClick={() => onOpenAdminSection('personnel', 'clinicalPersonnel')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-btn-primary rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>จัดการอาจารย์แพทย์ (CRUD)</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่ออาจารย์แพทย์, สาขาเฉพาะทาง, ว., หอผู้ป่วย..."
              className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm bg-white border med-border-soft rounded-lg focus:outline-none focus:border-[var(--portal-primary)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            แสดงผล <strong className="med-text-deep">{totalMatchedDoctors}</strong> ท่าน ใน{' '}
            <strong className="med-text-deep">{groupedFaculty.length}</strong> กลุ่มงาน
          </div>
        </div>

        {/* Department Interactive Filter Buttons */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="กรองตามกลุ่มงานคลินิก"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedDept === 'ทั้งหมด'}
            onClick={() => setSelectedDept('ทั้งหมด')}
            className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              selectedDept === 'ทั้งหมด'
                ? 'med-submenu-active border-transparent'
                : 'bg-white text-slate-700 med-border-soft hover:border-[var(--portal-primary)] med-hover-text-primary'
            }`}
          >
            ทุกกลุ่มงาน ({facultyList.length})
          </button>

          {orderedDepartmentNames.map((deptName) => {
            const count = countByDepartment.get(deptName) ?? 0;
            const active = selectedDept === deptName;
            return (
              <button
                key={deptName}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDept(deptName)}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  active
                    ? 'med-submenu-active border-transparent'
                    : 'med-bg-soft text-slate-700 med-border-soft hover:bg-white hover:border-[var(--portal-primary)] med-hover-text-primary'
                }`}
              >
                {deptName.replace(/^กลุ่มงาน/, '')} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Faculty Cards by Clinical Department */}
      {groupedFaculty.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-xl border border-dashed med-border-soft med-bg-soft space-y-2">
          <p className="text-sm font-semibold med-text-deep">
            ไม่พบข้อมูลอาจารย์แพทย์ที่ตรงกับเงื่อนไขการค้นหา
          </p>
          <p className="text-xs text-slate-500">
            ลองเปลี่ยนคำค้นหา หรือเลือกดูทุกกลุ่มงานคลินิก
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedDept('ทั้งหมด');
              setSearchQuery('');
            }}
            className="mt-2 inline-flex items-center px-3.5 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
          >
            แสดงทุกกลุ่มงาน
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {groupedFaculty.map((group) => (
            <div
              key={group.departmentName}
              className="rounded-xl border med-border-soft bg-white overflow-hidden"
            >
              {/* Department Header Band */}
              <div className="px-5 py-3.5 med-hero-surface text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs med-text-accent-soft">
                    <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{group.deptMeta?.nameEn ?? 'Clinical Department'}</span>
                    {group.deptMeta?.code && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{group.deptMeta.code}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">อาจารย์แพทย์ {group.doctors.length} ท่าน</span>
                  </div>
                  <h3 className="font-serif text-base sm:text-lg font-bold text-white">
                    {group.departmentName}
                  </h3>
                </div>

                {group.deptMeta && (
                  <div className="text-xs text-white/90 sm:text-right">
                    <div>หัวหน้ากลุ่มงาน: <strong className="text-white">{group.deptMeta.headPreceptor}</strong></div>
                    <div className="text-[11px] text-white/75 truncate max-w-md">
                      {group.deptMeta.wards}
                    </div>
                  </div>
                )}
              </div>

              {/* Faculty Grid inside Department */}
              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 med-bg-soft">
                {group.doctors.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDoctor(doc)}
                    className="text-left rounded-xl border med-border-soft bg-white p-4 hover:border-[var(--portal-primary)] hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3.5">
                        <StudentAvatar
                          studentName={doc.fullName}
                          photoUrl={doc.photoUrl}
                          size="lg"
                          className="ring-2 ring-slate-100 group-hover:ring-[var(--portal-gold-mid)]/60 transition-all"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                            <span className="font-mono font-semibold med-text-primary">
                              {doc.personnelCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{doc.medicalLicenseNo}</span>
                            <span aria-hidden="true">·</span>
                            <span className={statusTextTone(doc.status)}>{doc.status}</span>
                          </div>
                          <h4 className="text-sm sm:text-base font-bold med-text-deep group-hover:text-[var(--portal-primary)] transition-colors leading-snug">
                            {doc.fullName}
                          </h4>
                          <div className="text-xs font-medium med-text-accent">
                            {doc.yearLevel}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                        <div className="flex items-start gap-2">
                          <Award className="w-3.5 h-3.5 med-text-primary shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="leading-snug text-slate-800 font-medium">
                            {doc.institutionOrBoard}
                          </span>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 med-text-accent shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="leading-snug">{doc.currentWard}</span>
                        </div>
                        {doc.clinicSchedule && (
                          <div className="flex items-start gap-2">
                            <CalendarClock className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                            <span className="leading-snug text-slate-700 line-clamp-2">
                              {doc.clinicSchedule}
                            </span>
                          </div>
                        )}
                        {doc.advisoryTopics && doc.advisoryTopics.length > 0 && (
                          <div className="flex items-start gap-2">
                            <BookOpen className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                            <span className="leading-snug text-slate-600 line-clamp-1">
                              R2R/CPG: {doc.advisoryTopics.join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 line-clamp-1">{doc.supervisingNote}</span>
                      <span className="font-semibold med-text-primary group-hover:underline shrink-0 whitespace-nowrap">
                        รายละเอียด →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Faculty Profile Detail Modal */}
      {selectedDoctor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedDoctor.fullName}
        >
          <div className="bg-white border med-border-soft rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-med-fade-up">
            <div className="px-6 py-4 med-modal-header flex items-center justify-between gap-3">
              <div className="text-xs med-text-accent-soft">
                ทำเนียบอาจารย์แพทย์ · {selectedDoctor.department}
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoctor(null)}
                aria-label="ปิดหน้าต่างข้อมูลอาจารย์แพทย์"
                className="p-1 text-white/80 hover:text-white rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-start gap-4">
                <StudentAvatar
                  studentName={selectedDoctor.fullName}
                  photoUrl={selectedDoctor.photoUrl}
                  size="xl"
                  className="ring-2 ring-[var(--portal-soft-border)]"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                    <span className="font-mono font-semibold med-text-primary">
                      {selectedDoctor.personnelCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>ใบประกอบวิชาชีพ {selectedDoctor.medicalLicenseNo}</span>
                  </div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold med-text-deep leading-snug">
                    {selectedDoctor.fullName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold med-text-accent">{selectedDoctor.yearLevel}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className={statusTextTone(selectedDoctor.status)}>
                      {selectedDoctor.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl med-soft-panel p-4 space-y-2.5 text-xs sm:text-sm">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    กลุ่มงาน / สาขาวิชาเฉพาะทาง
                  </div>
                  <div className="font-semibold med-text-deep mt-0.5">
                    {selectedDoctor.department}
                  </div>
                  <div className="text-slate-700 mt-0.5">{selectedDoctor.institutionOrBoard}</div>
                </div>

                <div className="pt-2 border-t med-soft-divider">
                  <div className="text-[11px] font-semibold text-slate-500">
                    หอผู้ป่วย / คลินิกที่ปฏิบัติงาน
                  </div>
                  <div className="text-slate-800 mt-0.5">{selectedDoctor.currentWard}</div>
                </div>

                <div className="pt-2 border-t med-soft-divider">
                  <div className="text-[11px] font-semibold text-slate-500">
                    บทบาทด้านการสอนและกำกับดูแลนักศึกษาแพทย์
                  </div>
                  <div className="text-slate-800 mt-0.5 leading-relaxed">
                    {selectedDoctor.supervisingNote}
                  </div>
                </div>

                {selectedDoctor.clinicSchedule && (
                  <div className="pt-2 border-t med-soft-divider">
                    <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>ตารางออกตรวจคลินิก / ห้องผ่าตัด (OPD / OR Schedule)</span>
                    </div>
                    <div className="text-slate-800 mt-0.5 leading-relaxed">
                      {selectedDoctor.clinicSchedule}
                    </div>
                  </div>
                )}

                {selectedDoctor.advisoryTopics && selectedDoctor.advisoryTopics.length > 0 && (
                  <div className="pt-2 border-t med-soft-divider">
                    <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                      <span>หัวข้อที่ปรึกษา CPG / งานวิจัย R2R</span>
                    </div>
                    <ul className="mt-1 space-y-1 text-slate-800">
                      {selectedDoctor.advisoryTopics.map((topic) => (
                        <li key={topic} className="flex items-start gap-1.5 text-xs">
                          <span className="med-text-accent font-bold">·</span>
                          <span>{topic}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Contact Block respecting PDPA */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
                <div className="font-semibold med-text-deep flex items-center gap-1.5">
                  {isAuthenticated ? (
                    <UserCheck className="w-4 h-4 med-text-accent" aria-hidden="true" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  )}
                  <span>ช่องทางติดต่อประสานงานวิชาการ</span>
                </div>

                {isAuthenticated ? (
                  <div className="space-y-1 text-slate-700">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 med-text-primary shrink-0" aria-hidden="true" />
                      <span>{selectedDoctor.phoneOrPager}</span>
                    </div>
                    {selectedDoctor.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 med-text-primary shrink-0" aria-hidden="true" />
                        <span>{selectedDoctor.email}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-slate-600">
                    <span>
                      ติดต่อผ่านสำนักงาน ศพค. โรงพยาบาลสุรินทร์ (สงวนเบอร์/อีเมลส่วนตัวตาม PDPA)
                    </span>
                    {onRequireLogin && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDoctor(null);
                          onRequireLogin();
                        }}
                        className="text-xs font-semibold med-text-primary hover:underline whitespace-nowrap cursor-pointer"
                      >
                        เข้าสู่ระบบสมาชิก →
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {onSubmitLogbookToDoctor && (
                  <button
                    type="button"
                    onClick={() => {
                      const doctor = selectedDoctor;
                      setSelectedDoctor(null);
                      if (!isAuthenticated) {
                        onRequireLogin?.();
                        return;
                      }
                      onSubmitLogbookToDoctor(doctor);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-cta-primary rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ส่งเคส E-Logbook ให้อาจารย์ท่านนี้</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedDoctor(null)}
                  className="ml-auto px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg transition-colors cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

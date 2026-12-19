import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Send,
  UserCheck,
} from 'lucide-react';
import {
  AcademicAdvisingNote,
  CohortStudentRecord,
  CourseGradingConfig,
  LeaveRequest,
  LogbookEntry,
  StudentCourseScore,
  UserRole,
} from '../types/medicalSchool';
import { evaluateStudentGrade } from '../utils/gradeEvaluation';

interface EarlyWarningAdvisingPanelProps {
  role: UserRole;
  currentStudentId: string;
  currentUserName: string;
  cohortStudents: CohortStudentRecord[];
  studentScores: StudentCourseScore[];
  gradingConfigs: CourseGradingConfig[];
  logbookEntries: LogbookEntry[];
  leaveRequests: LeaveRequest[];
  advisingNotes: AcademicAdvisingNote[];
  onAddAdvisingNote?: (
    note: Omit<AcademicAdvisingNote, 'id' | 'createdAtIso' | 'createdAtLabel'>
  ) => void;
  onUpdateAdvisingStatus?: (id: string, status: AcademicAdvisingNote['status']) => void;
  onSendEarlyWarningAlert?: (summary: StudentRiskSummary) => Promise<void> | void;
}

export interface StudentRiskSummary {
  studentId: string;
  studentName: string;
  yearLevel: string;
  group: string;
  riskFlags: string[];
  severity: 'high' | 'watch' | 'normal';
}

export function EarlyWarningAdvisingPanel({
  role,
  currentStudentId,
  currentUserName,
  cohortStudents,
  studentScores,
  gradingConfigs,
  logbookEntries,
  leaveRequests,
  advisingNotes,
  onAddAdvisingNote,
  onUpdateAdvisingStatus,
  onSendEarlyWarningAlert,
}: EarlyWarningAdvisingPanelProps) {
  const isStaff = role !== 'student';
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState(
    cohortStudents[0]?.studentId ?? currentStudentId
  );
  const [actionPlan, setActionPlan] = useState('');
  const [followUpDate, setFollowUpDate] = useState('2026-12-02');
  const [initialStatus, setInitialStatus] =
    useState<AcademicAdvisingNote['status']>('ติดตามต่อเนื่อง');
  const [statusFilter, setStatusFilter] = useState<'all' | AcademicAdvisingNote['status']>('all');

  const visibleStudents = useMemo(() => {
    if (isStaff) return cohortStudents;
    return cohortStudents.filter((s) => s.studentId === currentStudentId);
  }, [isStaff, cohortStudents, currentStudentId]);

  const riskSummaries = useMemo<StudentRiskSummary[]>(() => {
    return visibleStudents
      .map((st) => {
        const flags: string[] = [];
        const scList = studentScores.filter((s) => s.studentId === st.studentId);
        scList.forEach((sc) => {
          const cfg = gradingConfigs.find((g) => g.courseCode === sc.courseCode);
          if (!cfg) return;
          const res = evaluateStudentGrade(sc, cfg);
          if (res.grade === 'F' || res.weightedTotal < cfg.mplPercent) {
            flags.push(`${sc.courseCode}: คะแนนรวม ${res.weightedTotal.toFixed(1)}% ต่ำกว่า MPL (${cfg.mplPercent}%)`);
          } else if (res.weightedTotal < cfg.mplPercent + 5) {
            flags.push(`${sc.courseCode}: คะแนนเฉียดเกณฑ์ MPL (${res.weightedTotal.toFixed(1)}%)`);
          }
          if (!sc.attitudeGatePassed) {
            flags.push(`${sc.courseCode}: ไม่ผ่านเกณฑ์เจตคติ (Attitude Gate)`);
          }
          if (sc.absenceDays >= 3) {
            flags.push(`${sc.courseCode}: ขาด/ลาปฏิบัติงานสะสม ${sc.absenceDays} วัน`);
          }
        });

        const studentLeaves = leaveRequests.filter((l) => l.studentName === st.studentName);
        if (studentLeaves.length >= 2) {
          flags.push(`ยื่นใบลาคลินิก ${studentLeaves.length} ครั้ง`);
        }

        const approvedLogs = logbookEntries.filter((e) => e.status === 'approved').length;
        if (st.studentId === currentStudentId && approvedLogs < 2) {
          flags.push(`เคส E-Logbook ที่ตรวจรับรองแล้วมีเพียง ${approvedLogs} เคส`);
        }

        const severity: StudentRiskSummary['severity'] =
          flags.some((f) => f.includes('ต่ำกว่า') || f.includes('ไม่ผ่านเกณฑ์'))
            ? 'high'
            : flags.length > 0
              ? 'watch'
              : 'normal';

        return {
          studentId: st.studentId,
          studentName: st.studentName,
          yearLevel: st.yearLevel,
          group: st.group,
          riskFlags: flags,
          severity,
        };
      })
      .sort((a, b) => {
        const rank = (s: StudentRiskSummary['severity']) =>
          s === 'high' ? 0 : s === 'watch' ? 1 : 2;
        return rank(a.severity) - rank(b.severity);
      });
  }, [
    visibleStudents,
    studentScores,
    gradingConfigs,
    leaveRequests,
    logbookEntries,
    currentStudentId,
  ]);

  const flaggedStudents = useMemo(
    () => riskSummaries.filter((r) => r.riskFlags.length > 0),
    [riskSummaries]
  );

  const visibleNotes = useMemo(() => {
    const scoped = isStaff
      ? advisingNotes
      : advisingNotes.filter((n) => n.studentId === currentStudentId);
    return scoped.filter((n) => statusFilter === 'all' || n.status === statusFilter);
  }, [advisingNotes, isStaff, currentStudentId, statusFilter]);

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddAdvisingNote || !actionPlan.trim()) return;
    const st = cohortStudents.find((c) => c.studentId === selectedStudentId);
    const riskSummary = riskSummaries.find((r) => r.studentId === selectedStudentId);
    onAddAdvisingNote({
      studentId: selectedStudentId,
      studentName: st?.studentName ?? selectedStudentId,
      advisorName: currentUserName,
      riskReasons:
        riskSummary && riskSummary.riskFlags.length > 0
          ? riskSummary.riskFlags
          : ['ติดตามพัฒนาการและให้คำปรึกษารายบุคคล'],
      actionPlan: actionPlan.trim(),
      followUpDate,
      status: initialStatus,
    });
    setActionPlan('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <section className="clinical-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b med-soft-divider">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold med-text-primary">
              <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Academic Early Warning & Advising Radar</span>
            </div>
            <h2 className="font-serif text-xl font-bold med-text-deep">
              {isStaff
                ? 'ระบบคัดกรองความเสี่ยงทางวิชาการและอาจารย์ที่ปรึกษา (Early Warning)'
                : 'สัญญาณแจ้งเตือนความก้าวหน้าและบันทึกคำปรึกษาจากอาจารย์ที่ปรึกษา'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              วิเคราะห์อัตโนมัติจากคะแนนเทียบเกณฑ์ MPL, Attitude Gate, สถิติการลา และความคืบหน้า E-Logbook
            </p>
          </div>

          {isStaff && onAddAdvisingNote && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>บันทึกการนัดพบอาจารย์ที่ปรึกษา</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border med-border-soft p-4">
            <div className="text-xs text-slate-500">กลุ่มเฝ้าระวังเร่งด่วน (ต่ำกว่า MPL)</div>
            <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
              {flaggedStudents.filter((s) => s.severity === 'high').length} คน
            </div>
          </div>
          <div className="bg-white rounded-xl border med-border-soft p-4">
            <div className="text-xs text-slate-500">กลุ่มติดตามใกล้ชิด (เฉียด MPL / วันลา)</div>
            <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
              {flaggedStudents.filter((s) => s.severity === 'watch').length} คน
            </div>
          </div>
          <div className="bg-white rounded-xl border med-border-soft p-4">
            <div className="text-xs text-slate-500">บันทึกการให้คำปรึกษาสะสม</div>
            <div className="mt-1 text-2xl font-bold med-text-deep tabular-nums">
              {visibleNotes.length} รายการ
            </div>
          </div>
        </div>

        {showAddForm && isStaff && onAddAdvisingNote && (
          <form
            onSubmit={handleSubmitNote}
            className="p-4 sm:p-5 med-soft-panel rounded-xl space-y-3"
          >
            <div className="text-xs font-semibold med-text-deep">
              บันทึกแผนดูแลและนัดพบนักศึกษาแพทย์ (Advisor Note)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  นักศึกษาแพทย์
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  {cohortStudents.map((st) => (
                    <option key={st.studentId} value={st.studentId}>
                      {st.studentName} ({st.studentId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  กำหนดติดตามผล (Follow-up)
                </label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  ระดับการติดตาม
                </label>
                <select
                  value={initialStatus}
                  onChange={(e) => setInitialStatus(e.target.value as AcademicAdvisingNote['status'])}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="ติดตามต่อเนื่อง">ติดตามต่อเนื่อง</option>
                  <option value="นัดพบด่วน">นัดพบด่วน</option>
                  <option value="ดีขึ้นแล้ว">ดีขึ้นแล้ว</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                แนวทางช่วยเหลือ / แผนปรับปรุงทางคลินิก (Remediation Plan)
              </label>
              <textarea
                rows={3}
                required
                value={actionPlan}
                onChange={(e) => setActionPlan(e.target.value)}
                placeholder="เช่น นัดทบทวน Case formulation สัปดาห์ละ 2 ครั้ง ร่วมกับแพทย์ประจำบ้านอาวุโส และฝึก Mock OSCE..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
              >
                บันทึกแผนดูแลนักศึกษา
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          <h3 className="text-sm font-semibold med-text-deep">
            ผลวิเคราะห์สัญญาณเตือนรายบุคคล
          </h3>
          {flaggedStudents.length === 0 ? (
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 flex items-center gap-2 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>ไม่พบสัญญาณความเสี่ยงต่ำกว่าเกณฑ์ MPL ในขอบเขตข้อมูลที่แสดง</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
              {flaggedStudents.map((st) => (
                <div
                  key={st.studentId}
                  className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-semibold ${
                          st.severity === 'high' ? 'text-rose-700' : 'text-amber-700'
                        }`}
                      >
                        {st.severity === 'high' ? 'ต้องเฝ้าระวังเร่งด่วน' : 'ติดตามใกล้ชิด'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-900">{st.studentName}</span>
                      <span className="font-mono text-slate-500">
                        ({st.studentId} · ปี {st.yearLevel} {st.group})
                      </span>
                    </div>
                    <ul className="list-disc list-inside text-slate-700 space-y-0.5">
                      {st.riskFlags.map((flag, idx) => (
                        <li key={idx}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                  {isStaff && (onAddAdvisingNote || onSendEarlyWarningAlert) && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onSendEarlyWarningAlert && (
                        <button
                          type="button"
                          onClick={() => void onSendEarlyWarningAlert(st)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>แจ้งเตือน LINE / Email</span>
                        </button>
                      )}
                      {onAddAdvisingNote && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(st.studentId);
                            setShowAddForm(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium med-soft-chip border hover:opacity-90 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>เปิดบันทึกคำปรึกษา</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="clinical-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b med-soft-divider">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 med-text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold med-text-deep">
              บันทึกการให้คำปรึกษาและการติดตามผล (Academic Advising Log)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 med-submenu-rail rounded-lg">
            {(['all', 'นัดพบด่วน', 'ติดตามต่อเนื่อง', 'ดีขึ้นแล้ว'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === st ? 'med-submenu-active' : 'text-slate-600'
                }`}
              >
                {st === 'all' ? 'ทั้งหมด' : st}
              </button>
            ))}
          </div>
        </div>

        {visibleNotes.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
            ยังไม่มีบันทึกการให้คำปรึกษาในเงื่อนไขที่เลือก
          </div>
        ) : (
          <div className="space-y-3">
            {visibleNotes.map((note) => (
              <div
                key={note.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{note.studentName}</span>
                    <span className="font-mono text-slate-500">({note.studentId})</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600">อาจารย์ที่ปรึกษา: {note.advisorName}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold border rounded-md ${
                      note.status === 'ดีขึ้นแล้ว'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : note.status === 'นัดพบด่วน'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {note.status}
                  </span>
                </div>

                {note.riskReasons.length > 0 && (
                  <div className="text-[11px] text-slate-600">
                    ประเด็นที่พบ: {note.riskReasons.join(' · ')}
                  </div>
                )}

                <p className="text-xs sm:text-sm text-slate-800 bg-slate-50 border border-slate-200/80 rounded-lg p-3 leading-relaxed">
                  {note.actionPlan}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 tabular-nums">
                  <div className="inline-flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
                    <span>นัดติดตามผล: {note.followUpDate} · บันทึกเมื่อ {note.createdAtLabel}</span>
                  </div>

                  {isStaff && onUpdateAdvisingStatus && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['นัดพบด่วน', 'ติดตามต่อเนื่อง', 'ดีขึ้นแล้ว'] as const).map((nextSt) => (
                        <button
                          key={nextSt}
                          type="button"
                          onClick={() => onUpdateAdvisingStatus(note.id, nextSt)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                            note.status === nextSt
                              ? 'med-bg-deep text-white med-border-primary'
                              : 'bg-white text-slate-700 border-slate-300 med-hover-soft'
                          }`}
                        >
                          {nextSt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

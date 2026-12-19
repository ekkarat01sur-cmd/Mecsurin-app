import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  Lock,
  MessageSquareHeart,
  QrCode,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { PreceptorFeedback, UserRole } from '../types/medicalSchool';

interface PreceptorFeedbackPanelProps {
  role: UserRole;
  feedbacks: PreceptorFeedback[];
  onAddFeedback: (item: Omit<PreceptorFeedback, 'id' | 'submittedAt'>) => void;
}

const DEPARTMENTS = [
  'กลุ่มงานอายุรศาสตร์',
  'กลุ่มงานศัลยศาสตร์',
  'กลุ่มงานสูติศาสตร์-นรีเวชวิทยา',
  'กลุ่มงานกุมารเวชศาสตร์',
  'กลุ่มงานเวชศาสตร์ฉุกเฉิน',
  'กลุ่มงานออร์โธปิดิกส์',
];

const COURSE_CODES = [
  'SUR-MED-401',
  'SUR-SURG-402',
  'SUR-OBG-501',
  'SUR-OBG-504',
  'SUR-PED-502',
  'SUR-EM-601',
  'SUR-ORTHO-503',
];

const PRECEPTORS = [
  'นพ.เอกรัตน์ วัฒนสุรินทร์',
  'พญ.นภัสสร สุขเจริญ',
  'นพ.ภูริทัต ศรีสวัสดิ์',
  'นพ.กิตติพงษ์ จันทรา',
  'พญ.ศิริพร วงศ์สุวรรณ',
  'พญ.ภิญญดา แก้วปลั่ง',
];

const ANONYMITY_THRESHOLD = 3;

export function PreceptorFeedbackPanel({
  role,
  feedbacks,
  onAddFeedback,
}: PreceptorFeedbackPanelProps) {
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [courseCode, setCourseCode] = useState(COURSE_CODES[0]);
  const [preceptorName, setPreceptorName] = useState(PRECEPTORS[0]);
  const [rotationPeriod, setRotationPeriod] = useState('รอบที่ 2 (พ.ย. – ธ.ค. 2569)');
  const [teachingScore, setTeachingScore] = useState(5);
  const [feedbackScore, setFeedbackScore] = useState(5);
  const [atmosphereScore, setAtmosphereScore] = useState(5);
  const [safetyCultureScore, setSafetyCultureScore] = useState(5);
  const [comment, setComment] = useState('');
  const [filterDept, setFilterDept] = useState<string>('ทั้งหมด');
  const [showQrSharePanel, setShowQrSharePanel] = useState(false);
  const [qrImageUrl, setQrImageUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  const isQaManager = role === 'admin' || role === 'course_officer';
  const canViewAnalytics = role === 'admin' || role === 'course_officer' || role === 'faculty';

  const feedbackShareUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return 'https://mec-surin.hospital.local/?tab=assessment&subtab=preceptor_feedback';
    }
    return `${window.location.origin}${window.location.pathname}?tab=assessment&subtab=preceptor_feedback`;
  }, []);

  useEffect(() => {
    if (!showQrSharePanel) return;
    let cancelled = false;
    void QRCode.toDataURL(feedbackShareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#032C22', light: '#FFFFFF' },
    }).then((dataUrl) => {
      if (!cancelled) setQrImageUrl(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [showQrSharePanel, feedbackShareUrl]);

  const filteredFeedbacks = useMemo(
    () =>
      filterDept === 'ทั้งหมด'
        ? feedbacks
        : feedbacks.filter((f) => f.department === filterDept),
    [feedbacks, filterDept]
  );

  const dimensionAverages = useMemo(() => {
    const source = filteredFeedbacks;
    if (source.length === 0) {
      return {
        teaching: 0,
        feedback: 0,
        atmosphere: 0,
        safety: 0,
        overall: 0,
      };
    }
    const teaching =
      source.reduce((sum, f) => sum + f.teachingScore, 0) / source.length;
    const feedback =
      source.reduce((sum, f) => sum + f.feedbackScore, 0) / source.length;
    const atmosphere =
      source.reduce((sum, f) => sum + f.atmosphereScore, 0) / source.length;
    const safety =
      source.reduce((sum, f) => sum + (f.safetyCultureScore ?? f.atmosphereScore), 0) /
      source.length;
    return {
      teaching,
      feedback,
      atmosphere,
      safety,
      overall: (teaching + feedback + atmosphere + safety) / 4,
    };
  }, [filteredFeedbacks]);

  const departmentBreakdown = useMemo(() => {
    const map = new Map<string, PreceptorFeedback[]>();
    for (const f of feedbacks) {
      const list = map.get(f.department) ?? [];
      list.push(f);
      map.set(f.department, list);
    }
    return Array.from(map.entries()).map(([dept, items]) => {
      const teaching = items.reduce((s, f) => s + f.teachingScore, 0) / items.length;
      const feedback = items.reduce((s, f) => s + f.feedbackScore, 0) / items.length;
      const atmosphere = items.reduce((s, f) => s + f.atmosphereScore, 0) / items.length;
      const safety =
        items.reduce((s, f) => s + (f.safetyCultureScore ?? f.atmosphereScore), 0) / items.length;
      const avg = (teaching + feedback + atmosphere + safety) / 4;
      return {
        dept,
        shortDept: dept.replace(/^กลุ่มงาน/, ''),
        count: items.length,
        teaching: Number(teaching.toFixed(2)),
        feedback: Number(feedback.toFixed(2)),
        atmosphere: Number(atmosphere.toFixed(2)),
        safety: Number(safety.toFixed(2)),
        avg: Number(avg.toFixed(2)),
      };
    });
  }, [feedbacks]);

  const chartDepartments = useMemo(
    () =>
      isQaManager
        ? departmentBreakdown
        : departmentBreakdown.filter((d) => d.count >= ANONYMITY_THRESHOLD),
    [departmentBreakdown, isQaManager]
  );

  // Per-instructor average leaderboard (respects Anonymity Threshold for non-QA viewers)
  const preceptorLeaderboard = useMemo(() => {
    const map = new Map<string, PreceptorFeedback[]>();
    for (const f of filteredFeedbacks) {
      const list = map.get(f.preceptorName) ?? [];
      list.push(f);
      map.set(f.preceptorName, list);
    }
    return Array.from(map.entries())
      .map(([name, items]) => {
        const teaching = items.reduce((s, f) => s + f.teachingScore, 0) / items.length;
        const feedback = items.reduce((s, f) => s + f.feedbackScore, 0) / items.length;
        const atmosphere = items.reduce((s, f) => s + f.atmosphereScore, 0) / items.length;
        const safety =
          items.reduce((s, f) => s + (f.safetyCultureScore ?? f.atmosphereScore), 0) /
          items.length;
        return {
          name,
          department: items[0]?.department ?? '-',
          count: items.length,
          teaching: Number(teaching.toFixed(2)),
          feedback: Number(feedback.toFixed(2)),
          overall: Number(((teaching + feedback + atmosphere + safety) / 4).toFixed(2)),
        };
      })
      .filter((row) => isQaManager || row.count >= ANONYMITY_THRESHOLD)
      .sort((a, b) => b.overall - a.overall || b.count - a.count);
  }, [filteredFeedbacks, isQaManager]);

  // Privacy guard: For non-QA faculty viewing filtered comments with < 3 submissions,
  // suppress raw comments to prevent de-anonymization.
  const commentStreamAllowed =
    isQaManager ||
    role === 'student' ||
    filteredFeedbacks.length >= ANONYMITY_THRESHOLD;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    onAddFeedback({
      department,
      courseCode,
      preceptorName,
      rotationPeriod,
      teachingScore,
      feedbackScore,
      atmosphereScore,
      safetyCultureScore,
      comment: comment.trim(),
    });
    setComment('');
  };

  const handleExportQaCsv = () => {
    const header = [
      'SubmittedAt',
      'Department',
      'CourseCode',
      'Preceptor',
      'RotationPeriod',
      'TeachingScore',
      'FeedbackScore',
      'AtmosphereScore',
      'SafetyCultureScore',
      'Comment',
    ];
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...filteredFeedbacks.map((f) =>
        [
          f.submittedAt,
          f.department,
          f.courseCode ?? '-',
          f.preceptorName,
          f.rotationPeriod,
          f.teachingScore,
          f.feedbackScore,
          f.atmosphereScore,
          f.safetyCultureScore ?? f.atmosphereScore,
          f.comment,
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `surin-mec-qa-evaluation-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportSummaryStatsCsv = () => {
    const header = [
      'Department',
      'ResponseCount',
      'BedsideTeachingAvg',
      'FeedbackAvg',
      'AtmosphereAvg',
      'SafetyCultureAvg',
      'OverallAvg',
    ];
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...chartDepartments.map((d) =>
        [
          d.dept,
          d.count,
          d.teaching,
          d.feedback,
          d.atmosphere,
          d.safety,
          d.avg,
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `surin-mec-qa-summary-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(feedbackShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-8">
      <div className="clinical-surface rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold med-text-deep flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 med-text-primary" aria-hidden="true" />
            ระบบประเมินอาจารย์แพทย์และหลักสูตรแบบไม่ระบุตัวตน (WFME Two-Way QA)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ระบบไม่บันทึกรหัสหรือชื่อนักศึกษาผู้ส่งลงฐานข้อมูล (Zero-Identity Storage) เพื่อความปลอดภัยทางจิตใจในการสะท้อนผลพัฒนาการเรียนการสอน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowQrSharePanel((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-soft-chip border hover:opacity-90 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
            <span>{showQrSharePanel ? 'ซ่อน QR แบบประเมิน' : 'QR แบบประเมินอาจารย์'}</span>
          </button>

          <div className="med-soft-panel rounded-lg px-4 py-2 text-right shrink-0">
            <div className="text-xs text-slate-500">คะแนนความพึงพอใจรวม</div>
            <div className="text-xl font-bold med-text-deep tabular-nums">
              {dimensionAverages.overall.toFixed(2)} / 5.00
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible QR Code Card for Preceptor Feedback Link */}
      {showQrSharePanel && (
        <section className="clinical-surface rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-6 border med-border-soft">
          <div className="shrink-0 bg-white p-2.5 border border-slate-200 rounded-xl">
            {qrImageUrl ? (
              <img
                src={qrImageUrl}
                alt="QR Code แบบประเมินอาจารย์แพทย์และรายวิชา ศศค. รพ.สุรินทร์"
                className="w-36 h-36 object-contain"
              />
            ) : (
              <div className="w-36 h-36 flex items-center justify-center text-xs text-slate-400">
                กำลังสร้าง QR...
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="text-sm font-semibold med-text-deep">
              QR Code สำหรับนักศึกษาแพทย์สแกนประเมินอาจารย์และรายวิชาปลาย Rotation
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              สามารถพิมพ์ติดหน้าบอร์ดหอผู้ป่วยหรือแสดงบนสไลด์ท้ายชั่วโมงบรรยาย เพื่อให้นักศึกษาเข้าสู่หน้าแบบประเมินนิรนามนี้ได้โดยตรง
            </p>
            <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-700 truncate">
              {feedbackShareUrl}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                )}
                <span>{copiedLink ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์แบบประเมิน'}</span>
              </button>
              {qrImageUrl && (
                <a
                  href={qrImageUrl}
                  download="SurinMEC_Preceptor_Feedback_QR.png"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium med-btn-primary rounded-lg whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ดาวน์โหลด QR (.png)</span>
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Aggregated Analytics Breakdown */}
      {canViewAnalytics && (
        <section className="clinical-surface rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b med-soft-divider pb-4">
            <div>
              <h3 className="text-base font-semibold med-text-deep flex items-center gap-2">
                <BarChart3 className="w-4.5 h-4.5 med-text-primary" aria-hidden="true" />
                ผลวิเคราะห์คุณภาพการสอนรายด้าน รายกลุ่มงาน และอาจารย์ผู้สอน (QA Analytics)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                อ้างอิงจากแบบประเมินทั้งหมด {filteredFeedbacks.length} ชุด · คุ้มครองความเป็นนิรนามเมื่อมีผู้ตอบ ≥ {ANONYMITY_THRESHOLD} คน
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="ทั้งหมด">ทุกกลุ่มงานคลินิก</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportSummaryStatsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ส่งออกสถิติสรุป CSV</span>
              </button>
              {isQaManager && (
                <button
                  type="button"
                  onClick={handleExportQaCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ส่งออก QA CSV เต็ม</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-3">
              {[
                { label: '1. คุณภาพการสอนข้างเตียง (Bedside Teaching)', value: dimensionAverages.teaching },
                { label: '2. การให้ข้อมูลป้อนกลับ (Constructive Feedback)', value: dimensionAverages.feedback },
                { label: '3. บรรยากาศการเรียนรู้และความสมดุลภาระงาน', value: dimensionAverages.atmosphere },
                { label: '4. ความปลอดภัยทางคลินิก (Psychological Safety)', value: dimensionAverages.safety },
              ].map((dim) => {
                const pct = Math.min(100, Math.round((dim.value / 5) * 100));
                return (
                  <div key={dim.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 font-medium">{dim.label}</span>
                      <span className="font-semibold med-text-deep tabular-nums">
                        {dim.value.toFixed(2)} / 5.00
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full med-bg-primary rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Department Comparison BarChart */}
            <div className="lg:col-span-6 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">กราฟเปรียบเทียบคะแนนเฉลี่ย 4 มิติรายกลุ่มงาน</span>
                {!isQaManager && (
                  <span className="text-[11px] text-slate-500">
                    แสดงกลุ่มงานที่มี ≥ {ANONYMITY_THRESHOLD} ชุด
                  </span>
                )}
              </div>
              {chartDepartments.length === 0 ? (
                <div className="h-44 flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200/70">
                  ยังไม่มีกลุ่มงานที่มีผู้ประเมินถึงเกณฑ์ขั้นต่ำ ({ANONYMITY_THRESHOLD} ชุด)
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartDepartments}
                      margin={{ top: 8, right: 8, left: -18, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="shortDept"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        interval={0}
                      />
                      <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        contentStyle={{
                          fontSize: '12px',
                          borderRadius: '8px',
                          borderColor: '#CBD5E1',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="teaching" name="การสอน" fill="#032C22" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="feedback" name="Feedback" fill="#006B52" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="atmosphere" name="บรรยากาศ" fill="#0D9488" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="safety" name="Safety" fill="#C89B3C" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Individual Preceptor Average Leaderboard */}
          <div className="border-t med-soft-divider pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold med-text-deep flex items-center gap-1.5">
                <Users className="w-4 h-4 med-text-primary" aria-hidden="true" />
                <span>สรุปคะแนนเฉลี่ยรายอาจารย์ผู้สอน (Preceptor Leaderboard)</span>
              </h4>
              <span className="text-[11px] text-slate-500">
                {isQaManager
                  ? 'มุมมองฝ่ายวิชาการ: แสดงผลทุกอาจารย์'
                  : `แสดงเฉพาะอาจารย์ที่มีแบบประเมิน ≥ ${ANONYMITY_THRESHOLD} ชุด เพื่อรักษาความลับผู้ตอบ`}
              </span>
            </div>

            {preceptorLeaderboard.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                ยังไม่มีอาจารย์ผู้สอนที่มีจำนวนแบบประเมินถึงเกณฑ์ขั้นต่ำ ({ANONYMITY_THRESHOLD} ชุด) ในตัวกรองนี้
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                      <th className="py-2.5 px-4">อาจารย์แพทย์</th>
                      <th className="py-2.5 px-4">กลุ่มงาน</th>
                      <th className="py-2.5 px-3 text-right tabular-nums">จำนวน (ชุด)</th>
                      <th className="py-2.5 px-3 text-right tabular-nums">สอนข้างเตียง</th>
                      <th className="py-2.5 px-3 text-right tabular-nums">Feedback</th>
                      <th className="py-2.5 px-4 text-right tabular-nums">คะแนนรวมเฉลี่ย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {preceptorLeaderboard.map((row) => (
                      <tr key={row.name} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                          {row.name}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{row.department}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.count}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.teaching.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.feedback.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold med-text-deep tabular-nums">
                          {row.overall.toFixed(2)} / 5.00
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Submit Anonymous Evaluation Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 clinical-surface rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              ส่งแบบประเมินรายวิชา / อาจารย์แพทย์
            </h3>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              ไม่ระบุชื่อผู้ส่ง
            </span>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">กลุ่มงาน / ภาควิชา</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">รหัสรายวิชา</label>
                <select
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono"
                >
                  {COURSE_CODES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">อาจารย์แพทย์ผู้สอน</label>
              <select
                value={preceptorName}
                onChange={(e) => setPreceptorName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {PRECEPTORS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">รอบการฝึกปฏิบัติงาน</label>
              <input
                type="text"
                value={rotationPeriod}
                onChange={(e) => setRotationPeriod(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                { label: '1. การสอนข้างเตียง (Bedside Teaching)', val: teachingScore, setter: setTeachingScore },
                { label: '2. การให้ข้อมูลป้อนกลับ (Feedback)', val: feedbackScore, setter: setFeedbackScore },
                { label: '3. บรรยากาศและสมดุลภาระงาน', val: atmosphereScore, setter: setAtmosphereScore },
                { label: '4. ความปลอดภัยในการซักถาม/เรียนรู้', val: safetyCultureScore, setter: setSafetyCultureScore },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-700">{item.label}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => item.setter(score)}
                        className={`w-7 h-7 rounded-md font-semibold tabular-nums cursor-pointer transition-colors ${
                          item.val >= score
                            ? 'med-bg-deep text-white'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ข้อเสนอแนะเชิงสร้างสรรค์เพื่อพัฒนาการเรียนการสอน
              </label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="จุดเด่นของรายวิชา หรือข้อเสนอแนะเพิ่มเติมในการจัดกิจกรรมวิชาการ..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 text-sm font-medium med-btn-primary rounded-lg cursor-pointer"
          >
            ส่งแบบประเมินแบบไม่ระบุตัวตน (Anonymous)
          </button>
        </form>

        {/* Aggregated Feedback Feed */}
        <div className="lg:col-span-7 clinical-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b med-soft-divider pb-3">
            <h3 className="text-base font-semibold med-text-deep">
              ข้อเสนอแนะเชิงสร้างสรรค์ล่าสุด ({filteredFeedbacks.length} รายการ)
            </h3>
            <span className="text-xs text-slate-500">
              {isQaManager ? 'มุมมองฝ่ายวิชาการ (QA)' : 'สรุปผลแบบนิรนาม'}
            </span>
          </div>

          {!commentStreamAllowed ? (
            <div className="p-6 med-soft-panel rounded-lg text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold med-text-deep">
                <Lock className="w-4 h-4 med-text-primary" aria-hidden="true" />
                คุ้มครองความเป็นส่วนตัวผู้ประเมิน (Anonymity Threshold)
              </div>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                กลุ่มงานที่เลือกมีข้อเสนอแนะน้อยกว่า {ANONYMITY_THRESHOLD} รายการ ระบบจึงแสดงเฉพาะค่าเฉลี่ยรวมด้านบน และซ่อนข้อความรายบุคคลเพื่อป้องกันการระบุตัวตนนักศึกษา
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredFeedbacks.map((item) => {
                const avg = (
                  (item.teachingScore +
                    item.feedbackScore +
                    item.atmosphereScore +
                    (item.safetyCultureScore ?? item.atmosphereScore)) /
                  4
                ).toFixed(1);
                return (
                  <div key={item.id} className="py-4 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900">
                        {item.preceptorName} ·{' '}
                        <span className="font-normal text-slate-600">
                          {item.department}
                          {item.courseCode ? ` (${item.courseCode})` : ''}
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                        <span>{avg} / 5.0</span>
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {item.rotationPeriod} · ส่งเมื่อ {item.submittedAt} · ไม่ระบุตัวตนผู้ส่ง
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{item.comment}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

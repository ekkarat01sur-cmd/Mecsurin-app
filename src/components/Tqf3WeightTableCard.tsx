import { Fragment, useMemo } from 'react';
import { BookOpenCheck } from 'lucide-react';
import { CourseGradingConfig } from '../types/medicalSchool';
import { buildTqf3Summary } from '../utils/gradeEvaluation';

interface Tqf3WeightTableCardProps {
  config: CourseGradingConfig;
}

export function Tqf3WeightTableCard({ config }: Tqf3WeightTableCardProps) {
  const summary = useMemo(() => buildTqf3Summary(config), [config]);

  return (
    <div className="border med-border-soft rounded-xl overflow-hidden bg-white shadow-sm">
      {/* Header matching มคอ. 3 structure */}
      <div className="px-5 py-3.5 med-bg-deep text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpenCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold">
            ตารางเกณฑ์การวัดและประเมินผลรายวิชาใน มคอ. 3
          </span>
        </div>
        <span className="text-xs font-mono text-amber-200 tabular-nums">
          {config.courseCode} · {config.courseName} · หน่วยกิต{' '}
          {config.creditStructureLabel || config.credits}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold">
              <th className="py-2.5 px-4 min-w-[260px]">องค์ประกอบ (มคอ. 3)</th>
              <th className="py-2.5 px-3 text-center whitespace-nowrap">ร้อยละ (%)</th>
              <th className="py-2.5 px-3 text-center whitespace-nowrap">วิธีการประเมินผล</th>
              <th className="py-2.5 px-3 text-center whitespace-nowrap">แบบประเมิน</th>
              <th className="py-2.5 px-3 text-center whitespace-nowrap">เกณฑ์การประเมิน</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {summary.domains.map((domainSec) => {
              // Group rows inside each domain by subGroupLabel preserving order
              const subGroups: {
                label: string;
                subtotal: number;
                items: typeof domainSec.rows;
              }[] = [];

              domainSec.rows.forEach((row) => {
                const existing = subGroups.find((sg) => sg.label === row.subGroupLabel);
                if (existing) {
                  existing.items.push(row);
                  existing.subtotal =
                    Math.round((existing.subtotal + row.weightPercent) * 10) / 10;
                } else {
                  subGroups.push({
                    label: row.subGroupLabel,
                    subtotal: row.weightPercent,
                    items: [row],
                  });
                }
              });

              return (
                <Fragment key={domainSec.domain}>
                  {/* Domain Band Row (หมวดความรู้ / หมวดทักษะ / หมวดเจตคติ) */}
                  <tr className="med-bg-soft border-t border-slate-200">
                    <td className="py-2 px-4 font-bold med-text-deep">
                      {domainSec.domainLabel}
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-bold med-text-deep tabular-nums">
                      {domainSec.totalPercent}%
                    </td>
                    <td colSpan={3} className="py-2 px-3 text-[11px] text-slate-500">
                      {domainSec.rows.length > 0
                        ? `${domainSec.rows.length} องค์ประกอบประเมิน`
                        : 'ยังไม่มีองค์ประกอบในหมวดนี้'}
                    </td>
                  </tr>

                  {subGroups.map((sg) => {
                    const showSubgroupHeader = sg.items.length > 1;
                    const breakdownExpr = sg.items
                      .map((item) => item.weightPercent)
                      .join('+');

                    return (
                      <Fragment key={`${domainSec.domain}-${sg.label}`}>
                        {showSubgroupHeader && (
                          <tr className="bg-slate-50/80 text-slate-700">
                            <td className="py-2 px-4 pl-7 font-semibold">{sg.label}</td>
                            <td className="py-2 px-3 text-center font-mono font-semibold tabular-nums">
                              {sg.subtotal}%
                              <span className="block text-[10px] font-normal text-slate-500">
                                ({breakdownExpr})
                              </span>
                            </td>
                            <td className="py-2 px-3 text-center text-[11px] text-slate-500">
                              {sg.items[0].assessmentMethod}
                            </td>
                            <td className="py-2 px-3 text-center text-[11px] text-slate-500">
                              {sg.items[0].instrumentType}
                            </td>
                            <td className="py-2 px-3 text-center text-[11px] font-semibold text-slate-600">
                              {sg.items[0].passingCriterion}
                            </td>
                          </tr>
                        )}

                        {sg.items.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/60">
                            <td className="py-2.5 px-4 pl-9">
                              <div className="font-medium text-slate-900">
                                {item.name}
                              </div>
                              {item.mappedTopics.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {item.mappedTopics.slice(0, 5).map((t, idx) => (
                                    <span
                                      key={`${item.id}-tk-${idx}`}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-700 rounded border border-slate-200"
                                      title={`${t.formShortName}: ${t.topicLabel}`}
                                    >
                                      <span className="font-mono font-semibold med-text-primary">
                                        {t.formShortName}
                                      </span>
                                      <span className="truncate max-w-[125px]">
                                        {t.topicLabel}
                                      </span>
                                    </span>
                                  ))}
                                  {item.mappedTopics.length > 5 && (
                                    <span className="text-[10px] text-slate-500 font-medium self-center">
                                      +{item.mappedTopics.length - 5} หัวข้อ
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-900 tabular-nums">
                              {item.weightPercent}
                            </td>
                            <td className="py-2.5 px-3 text-center text-slate-700">
                              {item.assessmentMethod}
                            </td>
                            <td className="py-2.5 px-3 text-center text-slate-700">
                              {item.instrumentType}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-semibold med-text-deep tabular-nums">
                              {item.passingCriterion}
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    );
                  })}
                </Fragment>
              );
            })}

            {/* Grand Total Row */}
            <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold">
              <td className="py-2.5 px-4 text-slate-900">รวมทั้งหมด</td>
              <td
                className={`py-2.5 px-3 text-center font-mono text-sm tabular-nums ${
                  summary.totalPercent === 100 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {summary.totalPercent}%
              </td>
              <td colSpan={3} className="py-2.5 px-3 text-[11px] font-normal text-slate-600">
                {summary.totalPercent === 100
                  ? 'น้ำหนักคะแนนครบ 100% ตามมาตรฐาน มคอ. 3'
                  : `น้ำหนักรวมปัจจุบัน ${summary.totalPercent}% (ควรปรับให้ครบ 100%)`}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

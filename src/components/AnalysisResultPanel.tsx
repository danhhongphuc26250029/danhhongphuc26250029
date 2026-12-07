import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  Info,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import type {
  DrugInteractionItem,
  InteractionAnalysisResult,
  SeverityLevel,
} from '../types/pharmacology.ts';

interface AnalysisResultPanelProps {
  result: InteractionAnalysisResult | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onRunSampleCase: () => void;
}

type SeverityFilter = 'Tất cả' | SeverityLevel;

function SeverityLabel({ severity }: { severity: SeverityLevel }) {
  if (severity === 'Nghiêm trọng') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap shrink-0">
        <AlertOctagon className="h-4 w-4 text-rose-600" aria-hidden="true" />
        Nghiêm trọng
      </span>
    );
  }
  if (severity === 'Trung bình') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
        Trung bình
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
      <Info className="h-4 w-4 text-emerald-600" aria-hidden="true" />
      Nhẹ
    </span>
  );
}

function getCardSurfaceClass(severity: SeverityLevel): string {
  if (severity === 'Nghiêm trọng') {
    return 'border-rose-200 bg-rose-50/40';
  }
  if (severity === 'Trung bình') {
    return 'border-amber-200 bg-amber-50/35';
  }
  return 'border-slate-200 bg-white';
}

function InteractionCard({ item }: { item: DrugInteractionItem }) {
  return (
    <article
      className={`rounded-xl border p-5 transition-colors ${getCardSurfaceClass(item.severity)}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-3.5">
        <div>
          <h4 className="font-display text-base font-semibold text-slate-900">
            {item.drugPair[0]}{' '}
            <span className="text-slate-400 font-normal" aria-hidden="true">
              ×
            </span>{' '}
            {item.drugPair[1]}
          </h4>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-700">
              {item.mechanismType}
            </span>
            <span aria-hidden="true">·</span>
            <span>{item.pathway}</span>
          </div>
        </div>

        <SeverityLabel severity={item.severity} />
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Cơ chế tương tác
          </dt>
          <dd className="mt-1 text-slate-800 leading-relaxed">
            {item.mechanismSummary}
          </dd>
        </div>

        <div className="border-t border-slate-200/60 pt-3">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Hệ quả lâm sàng tiềm ẩn
          </dt>
          <dd className="mt-1 text-slate-800 leading-relaxed">
            {item.clinicalConsequence}
          </dd>
        </div>

        <div className="border-t border-slate-200/60 pt-3">
          <dt className="text-xs font-semibold uppercase tracking-wide text-sky-800">
            Khuyến cáo xử trí &amp; theo dõi
          </dt>
          <dd className="mt-1 text-slate-900 font-medium leading-relaxed">
            {item.management}
          </dd>
        </div>
      </dl>

      <div className="mt-4 border-t border-slate-200/70 pt-2.5 text-xs text-slate-500">
        Nguồn đối chiếu: {item.evidenceSources.join(' · ')}
      </div>
    </article>
  );
}

export function AnalysisResultPanel({
  result,
  isLoading,
  error,
  onRetry,
  onRunSampleCase,
}: AnalysisResultPanelProps) {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('Tất cả');

  if (isLoading) {
    return (
      <section
        aria-live="polite"
        className="rounded-xl border border-slate-200 bg-white p-8"
      >
        <div className="flex items-start gap-4">
          <Loader2
            className="mt-0.5 h-6 w-6 animate-spin text-sky-700 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Dược sĩ lâm sàng đang phân tích đơn thuốc
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Hệ thống đang chuẩn hóa tên hoạt chất qua NIH NLM RxNorm, trích xuất mục tương tác từ nhãn thuốc OpenFDA và tổng hợp cơ chế dược động học / dược lực học.
            </p>
            <ul className="mt-4 space-y-2 text-xs text-slate-600">
              <li>01. Chuẩn hóa danh pháp INN &amp; mã RxCUI / phân nhóm ATC</li>
              <li>02. Đối chiếu cảnh báo nhãn thuốc OpenFDA Drug Label</li>
              <li>03. Phân loại mức độ (Nhẹ, Trung bình, Nghiêm trọng) &amp; đề xuất xử trí</li>
            </ul>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50/60 p-6"
      >
        <div className="flex items-start gap-3">
          <AlertOctagon
            className="mt-0.5 h-5 w-5 text-rose-700 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-semibold text-rose-900">
              Không thể hoàn tất phân tích
            </h3>
            <p className="mt-1 text-sm text-rose-800 leading-relaxed">
              {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Thử phân tích lại
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-8">
        <div className="max-w-2xl">
          <h3 className="font-display text-xl font-semibold text-slate-900">
            Báo cáo Hội chẩn Dược lâm sàng
          </h3>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Nhập danh sách các thuốc bệnh nhân đang sử dụng ở khung bên trái và nhấn{' '}
            <strong className="text-slate-900">Phân tích</strong> để nhận đánh giá tương tác thuốc chi tiết.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3 border-t border-slate-100 pt-6">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                01. Chuẩn hóa RxNorm
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Ánh xạ biệt dược và hoạt chất sang mã RxCUI và phân nhóm điều trị ATC.
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900">
                02. Đối chiếu OpenFDA
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Truy vấn trực tiếp dữ liệu tương tác và cảnh báo từ nhãn thuốc chính thức FDA.
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900">
                03. Phân tầng lâm sàng
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Phân loại mức độ Nhẹ, Trung bình, Nghiêm trọng kèm cơ chế CYP450/PD ngắn gọn.
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Muốn xem thử quy trình phân tích trên một đơn thuốc tim mạch mẫu?
            </p>
            <button
              type="button"
              onClick={onRunSampleCase}
              className="rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Chạy thử Ca 1 (Warfarin + Aspirin + Amiodarone)
            </button>
          </div>
        </div>
      </section>
    );
  }

  const filteredInteractions =
    severityFilter === 'Tất cả'
      ? result.interactions
      : result.interactions.filter((item) => item.severity === severityFilter);

  const filterTabs: Array<{ label: SeverityFilter; count: number }> = [
    { label: 'Tất cả', count: result.interactions.length },
    { label: 'Nghiêm trọng', count: result.summary.severeCount },
    { label: 'Trung bình', count: result.summary.moderateCount },
    { label: 'Nhẹ', count: result.summary.minorCount },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Overview Strip */}
      <section
        aria-label="Tóm tắt kết quả phân tích"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Kết quả Kiểm tra Tương tác Thuốc
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Đối chiếu trên {result.databasesConsulted.join(' · ')}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {new Date(result.analyzedAt).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div className="border-r border-slate-100 pr-3">
            <div className="text-xs text-slate-500">Số thuốc</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {result.summary.totalDrugsAnalyzed}
            </div>
          </div>
          <div className="sm:border-r border-slate-100 pr-3">
            <div className="text-xs text-slate-500">Cặp đối chiếu</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {result.summary.totalPairsChecked}
            </div>
          </div>
          <div className="border-r border-slate-100 pr-3">
            <div className="text-xs font-medium text-rose-700">
              ✖ Nghiêm trọng
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
              {result.summary.severeCount}
            </div>
          </div>
          <div className="sm:border-r border-slate-100 pr-3">
            <div className="text-xs font-medium text-amber-700">
              ▲ Trung bình
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {result.summary.moderateCount}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-emerald-700">● Nhẹ</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {result.summary.minorCount}
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4 space-y-2.5 text-sm">
          <p className="text-slate-800 leading-relaxed">
            <strong className="font-semibold text-slate-900">
              Đánh giá chung:{' '}
            </strong>
            {result.summary.overallAssessment}
          </p>
          <p className="text-slate-700 leading-relaxed">
            <strong className="inline-flex items-center gap-1.5 font-semibold text-sky-900">
              <BookOpen className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
              Lưu ý thực hành cho sinh viên Dược:{' '}
            </strong>
            {result.summary.pharmacistNotes}
          </p>
        </div>
      </section>

      {/* Normalized Drug Profiles Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
          <h4 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Database className="h-4 w-4 text-sky-700" aria-hidden="true" />
            Chuẩn hóa hoạt chất từ cơ sở dữ liệu dược lý
          </h4>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {result.normalizedDrugs.length} hoạt chất
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="px-5 py-2.5 font-medium">Thuốc đã nhập</th>
                <th className="px-4 py-2.5 font-medium">Tên chuẩn hóa (INN)</th>
                <th className="px-4 py-2.5 font-medium">Mã RxCUI</th>
                <th className="px-4 py-2.5 font-medium">Nhóm ATC / Dược lý</th>
                <th className="px-5 py-2.5 font-medium">Nguồn xác thực</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.normalizedDrugs.map((drug, idx) => (
                <tr key={`${drug.inputName}-${idx}`} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {drug.inputName}
                  </td>
                  <td className="px-4 py-3 text-slate-800">
                    {drug.vietnameseName}
                    {drug.genericName.toLowerCase() !==
                    drug.vietnameseName.toLowerCase()
                      ? ` (${drug.genericName})`
                      : ''}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">
                    {drug.rxcui ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {drug.atcClass ?? 'Chưa phân loại ATC'}
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {drug.sources.join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactions List with Interactive Filter Tabs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-display text-base font-semibold text-slate-900">
            Chi tiết tương tác thuốc tiềm ẩn
          </h4>

          <div
            role="tablist"
            aria-label="Lọc theo mức độ nghiêm trọng"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {filterTabs.map((tab) => {
              const active = severityFilter === tab.label;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSeverityFilter(tab.label)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>
        </div>

        {result.interactions.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-6 flex items-start gap-3">
            <CheckCircle2
              className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h5 className="text-sm font-semibold text-emerald-900">
                Không phát hiện tương tác thuốc có ý nghĩa lâm sàng đáng kể
              </h5>
              <p className="mt-1 text-sm text-emerald-800 leading-relaxed">
                Các hoạt chất trong danh sách hiện tại không ghi nhận cặp tương tác Nghiêm trọng hoặc Trung bình phổ biến. Vẫn cần theo dõi đáp ứng cá thể và chức năng gan, thận của người bệnh.
              </p>
            </div>
          </div>
        ) : filteredInteractions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Không có tương tác nào thuộc mức độ “{severityFilter}” trong đơn thuốc này.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredInteractions.map((item) => (
              <InteractionCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* Mandatory Medical Disclaimer at the end of every result */}
      <aside
        aria-label="Cảnh báo miễn trừ trách nhiệm y khoa"
        className="rounded-xl border border-slate-300 bg-slate-100/80 p-5"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 text-slate-700 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-900">
              Cảnh báo miễn trừ trách nhiệm y khoa
            </h5>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {result.medicalDisclaimer}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

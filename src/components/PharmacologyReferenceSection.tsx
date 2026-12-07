import { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, Info, Plus, Search } from 'lucide-react';
import { PHARMACOPEIA_CATALOG } from '../data/pharmacopeia.ts';

interface PharmacologyReferenceSectionProps {
  onAddDrugToPrescription: (innName: string) => void;
}

export function PharmacologyReferenceSection({
  onAddDrugToPrescription,
}: PharmacologyReferenceSectionProps) {
  const [filterText, setFilterText] = useState('');

  const filteredDrugs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return PHARMACOPEIA_CATALOG.slice(0, 12);
    return PHARMACOPEIA_CATALOG.filter(
      (item) =>
        item.inn.toLowerCase().includes(q) ||
        item.viName.toLowerCase().includes(q) ||
        item.atcCode.toLowerCase().includes(q) ||
        item.drugClassVi.toLowerCase().includes(q) ||
        item.cypRole.toLowerCase().includes(q) ||
        item.brandExamples.some((b) => b.toLowerCase().includes(q))
    ).slice(0, 16);
  }, [filterText]);

  return (
    <div className="mt-16 space-y-12 border-t border-slate-200 pt-12">
      {/* Authoritative Pharmacological Databases Integrated */}
      <section id="databases" aria-labelledby="databases-heading">
        <div className="max-w-3xl">
          <h2
            id="databases-heading"
            className="font-display text-2xl font-bold tracking-tight text-slate-900"
          >
            Cơ sở dữ liệu dược lý tích hợp
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Mỗi lượt phân tích kết hợp truy vấn thời gian thực từ các nguồn dữ liệu y dược chuẩn hóa quốc tế cùng hệ quy chiếu Dược thư Quốc gia Việt Nam.
          </p>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-mono text-slate-500">
              01 · NIH NLM REST API
            </div>
            <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900">
              NIH RxNorm &amp; RxClass
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Chuẩn hóa tên thuốc thương mại/hoạt chất sang mã định danh quốc tế RxCUI và phân nhóm điều trị giải phẫu hóa học (ATC).
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-mono text-slate-500">
              02 · U.S. FDA OpenData
            </div>
            <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900">
              OpenFDA Drug Label
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Trích xuất trực tiếp mục cảnh báo hộp đen (Boxed Warning), chống chỉ định và tương tác thuốc từ tờ hướng dẫn chính thức của FDA.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-mono text-slate-500">
              03 · Dược lâm sàng
            </div>
            <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900">
              Dược thư QGVN &amp; Lexicomp
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Tổng hợp cơ chế chuyển hóa CYP450/P-gp và hướng dẫn theo dõi lâm sàng thực tế phù hợp bối cảnh kê đơn tại Việt Nam.
            </p>
          </div>
        </div>

        {/* Interactive Pharmacopeia Quick Table */}
        <div className="mt-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Bảng tra cứu nhanh CYP450 &amp; Mã ATC thường gặp
              </h3>
              <p className="text-xs text-slate-500">
                Nhấn “+ Đưa vào đơn” để thêm trực tiếp hoạt chất vào ô phân tích phía trên.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Lọc theo tên thuốc, CYP3A4, ATC..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="px-5 py-2.5 font-medium">Hoạt chất (INN)</th>
                  <th className="px-4 py-2.5 font-medium">Mã ATC</th>
                  <th className="px-4 py-2.5 font-medium">Nhóm dược lý</th>
                  <th className="px-4 py-2.5 font-medium">Đặc điểm chuyển hóa / CYP</th>
                  <th className="px-5 py-2.5 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDrugs.map((entry) => (
                  <tr key={entry.inn} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900">
                        {entry.viName}
                      </div>
                      <div className="text-slate-500">
                        {entry.inn}
                        {entry.brandExamples.length > 0
                          ? ` · ${entry.brandExamples.slice(0, 2).join(', ')}`
                          : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">
                      {entry.atcCode}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {entry.drugClassVi}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {entry.cypRole}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onAddDrugToPrescription(entry.inn)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-400 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        Đưa vào đơn
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Severity Classification Methodology */}
      <section id="methodology" aria-labelledby="methodology-heading">
        <div className="max-w-3xl">
          <h2
            id="methodology-heading"
            className="font-display text-2xl font-bold tracking-tight text-slate-900"
          >
            Thang phân loại mức độ nghiêm trọng
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Mỗi cặp tương tác được đánh giá dựa trên ý nghĩa lâm sàng và khả năng kiểm soát để hỗ trợ sinh viên Dược thiết lập ưu tiên xử trí.
          </p>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-5">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-800">
              <AlertOctagon className="h-4 w-4 text-rose-600" aria-hidden="true" />
              Nghiêm trọng (Major)
            </div>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              Nguy cơ cao gây độc tính nặng hoặc đe dọa tính mạng (xuất huyết, xoắn đỉnh QT, tiêu cơ vân, hội chứng Serotonin). Thường chống chỉ định phối hợp hoặc bắt buộc đổi thuốc thay thế.
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/35 p-5">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Trung bình (Moderate)
            </div>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              Tương tác làm biến đổi đáng kể nồng độ hoặc hiệu lực điều trị. Có thể tiếp tục phối hợp nếu hiệu chỉnh liều, giãn cách thời điểm uống thuốc hoặc theo dõi sát xét nghiệm.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
              <Info className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Nhẹ (Minor)
            </div>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">
              Ảnh hưởng lâm sàng hạn chế và ít khi đòi hỏi thay đổi phác đồ. Chủ yếu theo dõi triệu chứng thông thường và hướng dẫn người bệnh tuân thủ đúng cách dùng.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

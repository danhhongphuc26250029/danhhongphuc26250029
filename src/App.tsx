import { useMemo, useState } from 'react';
import { Header } from './components/Header.tsx';
import { PrescriptionInputPanel } from './components/PrescriptionInputPanel.tsx';
import { AnalysisResultPanel } from './components/AnalysisResultPanel.tsx';
import { PharmacologyReferenceSection } from './components/PharmacologyReferenceSection.tsx';
import { CLINICAL_CASE_PRESETS } from './data/pharmacopeia.ts';
import type {
  ClinicalCasePreset,
  InteractionAnalysisResult,
} from './types/pharmacology.ts';

function parseMedicationList(rawText: string): string[] {
  const tokens = rawText
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(token);
    }
  }
  return unique;
}

export default function App() {
  const [drugInputText, setDrugInputText] = useState<string>(
    'Warfarin 5mg\nAspirin 81mg\nOmeprazole 20mg'
  );
  const [patientContext, setPatientContext] = useState<string>(
    'Bệnh nhân nam 68 tuổi, rung nhĩ mạn tính và bệnh mạch vành ổn định.'
  );
  const [result, setResult] = useState<InteractionAnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const parsedDrugs = useMemo(
    () => parseMedicationList(drugInputText),
    [drugInputText]
  );

  const runAnalysis = async (drugsToAnalyze: string[], contextToUse: string) => {
    if (drugsToAnalyze.length < 2) {
      setError('Vui lòng nhập ít nhất 2 loại thuốc để tiến hành phân tích tương tác.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/analyze-interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drugs: drugsToAnalyze,
          patientContext: contextToUse,
        }),
      });

      const data = (await response.json()) as InteractionAnalysisResult & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error || `Lỗi máy chủ (${response.status}) khi phân tích đơn thuốc.`
        );
      }

      setResult(data);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối tới dịch vụ phân tích dược lâm sàng.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyze = () => {
    void runAnalysis(parsedDrugs, patientContext);
  };

  const handleSelectPreset = (preset: ClinicalCasePreset) => {
    const nextText = preset.drugs.join('\n');
    setDrugInputText(nextText);
    setPatientContext(preset.patientContext);
    setError(null);
  };

  const handleRunSampleCase = () => {
    const sample = CLINICAL_CASE_PRESETS[0];
    const nextText = sample.drugs.join('\n');
    setDrugInputText(nextText);
    setPatientContext(sample.patientContext);
    void runAnalysis(sample.drugs, sample.patientContext);
  };

  const handleReset = () => {
    setDrugInputText('');
    setPatientContext('');
    setResult(null);
    setError(null);
  };

  const handleAddDrugFromTable = (innName: string) => {
    const exists = parsedDrugs.some(
      (d) => d.toLowerCase() === innName.toLowerCase()
    );
    if (!exists) {
      const nextText = drugInputText.trim()
        ? `${drugInputText.trim()}\n${innName}`
        : innName;
      setDrugInputText(nextText);
    }
    const workspaceEl = document.getElementById('workspace');
    workspaceEl?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header onReset={handleReset} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero / Workspace Title & Student Attribution */}
        <section id="workspace" className="mb-8 border-b border-slate-200 pb-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="text-xs font-medium text-sky-800">
                Dược lâm sàng &amp; Cảnh giác dược · Tài nguyên học tập Sinh viên Dược
              </div>
              <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                Trợ lý Tra cứu &amp; Cảnh báo Tương tác Thuốc
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                Công cụ hỗ trợ kiểm tra tương tác thuốc tiềm ẩn, phân loại mức độ nghiêm trọng và giải thích cơ chế dược động học / dược lực học dựa trên NIH RxNorm, OpenFDA Drug Label và Dược thư Quốc gia Việt Nam.
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
              <div className="font-semibold text-slate-900">
                Nguyễn Bích Diệp
              </div>
              <div className="mt-0.5 font-mono text-slate-600 tabular-nums">
                MSSV: 26250036 · Lớp: 262501
              </div>
              <div className="mt-0.5 text-slate-600">
                Khoa Điều dưỡng, Trường Đại học Gia Định
              </div>
              <div className="mt-0.5 text-slate-500">
                nguyenbichdiep1004@gmail.com
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Split Console: Left Control Panel (5 cols) + Right Clinical Stage (7 cols) */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <PrescriptionInputPanel
              drugInputText={drugInputText}
              onChangeDrugInputText={setDrugInputText}
              patientContext={patientContext}
              onChangePatientContext={setPatientContext}
              parsedDrugs={parsedDrugs}
              onAnalyze={handleAnalyze}
              onSelectPreset={handleSelectPreset}
              onClearAll={handleReset}
              isLoading={isLoading}
            />
          </div>

          <div className="lg:col-span-7">
            <AnalysisResultPanel
              result={result}
              isLoading={isLoading}
              error={error}
              onRetry={handleAnalyze}
              onRunSampleCase={handleRunSampleCase}
            />
          </div>
        </div>

        <PharmacologyReferenceSection
          onAddDrugToPrescription={handleAddDrugFromTable}
        />
      </main>

      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <span className="font-semibold text-slate-900">
              PharmCheck VN – Trợ lý Tra cứu &amp; Cảnh báo Tương tác Thuốc
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              Nguyễn Bích Diệp (MSSV: 26250036 · Lớp: 262501 · Khoa Điều dưỡng, Trường Đại học Gia Định · nguyenbichdiep1004@gmail.com)
            </span>
          </div>
          <div className="text-slate-500">
            Copyright © 2026 Nguyễn Bích Diệp · Chỉ mang tính tham khảo giáo dục, không thay thế chỉ định y tế.
          </div>
        </div>
      </footer>
    </div>
  );
}

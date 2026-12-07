import { useEffect, useState } from 'react';
import { Loader2, Plus, Search, Stethoscope, Trash2 } from 'lucide-react';
import { CLINICAL_CASE_PRESETS } from '../data/pharmacopeia.ts';
import type { ClinicalCasePreset, PharmacopeiaEntry } from '../types/pharmacology.ts';

interface PrescriptionInputPanelProps {
  drugInputText: string;
  onChangeDrugInputText: (value: string) => void;
  patientContext: string;
  onChangePatientContext: (value: string) => void;
  parsedDrugs: string[];
  onAnalyze: () => void;
  onSelectPreset: (preset: ClinicalCasePreset) => void;
  onClearAll: () => void;
  isLoading: boolean;
}

export function PrescriptionInputPanel({
  drugInputText,
  onChangeDrugInputText,
  patientContext,
  onChangePatientContext,
  parsedDrugs,
  onAnalyze,
  onSelectPreset,
  onClearAll,
  isLoading,
}: PrescriptionInputPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState<PharmacopeiaEntry[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/drugs/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { results?: PharmacopeiaEntry[] };
          setSuggestions(data.results ?? []);
        }
      } catch {
        // Ignore aborted searches
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  const handleAddDrug = (drugName: string) => {
    const clean = drugName.trim();
    if (!clean) return;

    const alreadyPresent = parsedDrugs.some(
      (d) => d.toLowerCase() === clean.toLowerCase()
    );
    if (!alreadyPresent) {
      const nextText = drugInputText.trim()
        ? `${drugInputText.trim()}\n${clean}`
        : clean;
      onChangeDrugInputText(nextText);
    }
    setSearchTerm('');
    setSuggestions([]);
    setShowDropdown(false);
  };

  const handleRemoveDrug = (indexToRemove: number) => {
    const remaining = parsedDrugs.filter((_, idx) => idx !== indexToRemove);
    onChangeDrugInputText(remaining.join('\n'));
  };

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="prescription-input-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2
              id="prescription-input-heading"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Danh sách thuốc bệnh nhân đang dùng
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Nhập trực tiếp danh sách hoạt chất hoặc biệt dược (cách nhau bởi dấu phẩy hoặc xuống dòng).
            </p>
          </div>
          {drugInputText.trim().length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Xóa tất cả
            </button>
          )}
        </div>

        {/* Quick Search & Autocomplete from Pharmacopeia + NIH RxNorm */}
        <div className="relative mt-5">
          <label
            htmlFor="drug-quick-search"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Tìm nhanh hoạt chất / biệt dược để thêm vào đơn
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="drug-quick-search"
              type="text"
              value={searchTerm}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setShowDropdown(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchTerm.trim()) {
                  e.preventDefault();
                  handleAddDrug(suggestions[0]?.inn ?? searchTerm);
                }
              }}
              placeholder="Ví dụ: Warfarin, Plavix, Omeprazol, Panadol..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50/60 py-2.5 pl-9 pr-20 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600/15"
            />
            {searchTerm.trim() && (
              <button
                type="button"
                onClick={() => handleAddDrug(searchTerm)}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Thêm
              </button>
            )}
          </div>

          {showDropdown && searchTerm.trim().length >= 2 && (
            <div className="absolute z-20 mt-1.5 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
              {isSearching ? (
                <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Đang tra cứu danh mục Dược thư & NIH RxNorm...
                </div>
              ) : suggestions.length > 0 ? (
                <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
                  {suggestions.map((entry) => (
                    <li key={`${entry.inn}-${entry.atcCode}`}>
                      <button
                        type="button"
                        onClick={() => handleAddDrug(entry.inn)}
                        className="flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {entry.viName}{' '}
                            <span className="font-normal text-slate-500">
                              ({entry.inn})
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 truncate">
                            {entry.drugClassVi}
                            {entry.brandExamples.length > 0
                              ? ` · Biệt dược: ${entry.brandExamples.join(', ')}`
                              : ''}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                          {entry.atcCode}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-3.5 py-3 text-xs text-slate-500">
                  Không thấy trong danh mục gợi ý. Nhấn <strong>Thêm</strong> để đưa “{searchTerm}” vào danh sách kiểm tra trực tiếp.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main Medication List Textarea */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="medication-list-input"
              className="block text-xs font-medium text-slate-700"
            >
              Ô nhập danh sách các loại thuốc bệnh nhân đang dùng
            </label>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {parsedDrugs.length} thuốc đã nhận diện
            </span>
          </div>
          <textarea
            id="medication-list-input"
            rows={5}
            value={drugInputText}
            onChange={(e) => onChangeDrugInputText(e.target.value)}
            placeholder={`Nhập mỗi thuốc một dòng hoặc ngăn cách bởi dấu phẩy:\nWarfarin 5mg\nAspirin 81mg\nOmeprazole 20mg\nAmiodarone 200mg`}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
          />
        </div>

        {/* Parsed Drugs Compact Index List (Clean tabular lines, no pills) */}
        {parsedDrugs.length > 0 && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <div className="text-xs font-medium text-slate-500 mb-2">
              Danh sách sẽ gửi kiểm tra ({parsedDrugs.length}):
            </div>
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/50">
              {parsedDrugs.map((drug, idx) => (
                <li
                  key={`${drug}-${idx}`}
                  className="flex items-center justify-between gap-3 px-3 py-1.5 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="font-medium text-slate-800 truncate">
                      {drug}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveDrug(idx)}
                    aria-label={`Xóa ${drug}`}
                    className="text-xs text-slate-400 hover:text-rose-600 px-1.5 py-0.5 cursor-pointer shrink-0"
                  >
                    Xóa
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Patient Clinical Context */}
        <div className="mt-4">
          <label
            htmlFor="patient-context-input"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Bối cảnh lâm sàng / Bệnh nền (tùy chọn)
          </label>
          <input
            id="patient-context-input"
            type="text"
            value={patientContext}
            onChange={(e) => onChangePatientContext(e.target.value)}
            placeholder="Ví dụ: Bệnh nhân 68 tuổi, rung nhĩ, suy thận độ 3 (eGFR 42 mL/phút)..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
          />
        </div>

        {/* Primary CTA Button: Phân tích */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isLoading || parsedDrugs.length < 2}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Đang đối chiếu cơ sở dữ liệu &amp; phân tích...
              </>
            ) : (
              <>
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                Phân tích
              </>
            )}
          </button>
          {parsedDrugs.length < 2 && (
            <p className="text-xs text-slate-500 text-center">
              Cần ít nhất 2 loại thuốc để hệ thống tiến hành kiểm tra tương tác cặp đôi.
            </p>
          )}
        </div>
      </section>

      {/* Clinical Case Presets for Pharmacy Students */}
      <section
        id="presets"
        aria-labelledby="presets-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="border-b border-slate-100 pb-3">
          <h3
            id="presets-heading"
            className="font-display text-base font-semibold text-slate-900"
          >
            Ca lâm sàng thực hành cho sinh viên Dược
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Chọn nhanh một tình huống đơn thuốc điển hình để nạp vào ô nhập và quan sát phân tích.
          </p>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {CLINICAL_CASE_PRESETS.map((preset) => (
            <div key={preset.id} className="py-3 first:pt-0 last:pb-0">
              <button
                type="button"
                onClick={() => onSelectPreset(preset)}
                disabled={isLoading}
                className="group w-full text-left rounded-lg p-2 -mx-2 hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-sky-700 transition-colors">
                    {preset.title}
                  </span>
                  <span className="text-xs font-medium text-sky-700 whitespace-nowrap shrink-0">
                    Nạp đơn thuốc
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {preset.specialty} · {preset.drugs.join(' + ')}
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {preset.learningFocus}
                </p>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  PHARMACOPEIA_CATALOG,
  findLocalDrugMatch,
} from './src/data/pharmacopeia.ts';
import type {
  DrugInteractionItem,
  DrugProfile,
  InteractionAnalysisResult,
  MechanismCategory,
  SeverityLevel,
} from './src/types/pharmacology.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const MANDATORY_MEDICAL_DISCLAIMER =
  'Cảnh báo miễn trừ trách nhiệm y khoa: Kết quả phân tích tương tác thuốc từ hệ thống AI và cơ sở dữ liệu dược lý chỉ phục vụ mục đích học tập, nghiên cứu và tham khảo chuyên môn cho sinh viên Dược. Thông tin này không thay thế chẩn đoán lâm sàng, kê đơn hoặc quyết định điều trị của bác sĩ và dược sĩ lâm sàng có chứng chỉ hành nghề. Luôn đối chiếu Dược thư Quốc gia Việt Nam, tờ hướng dẫn sử dụng thuốc chính thức và tình trạng thực tế của người bệnh trước khi áp dụng lâm sàng.';

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripDosage(raw: string): string {
  return raw
    .replace(/\b\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|ui|%)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface RxNormLookupResult {
  rxcui: string | null;
  atcClass: string | null;
  resolvedName: string | null;
}

async function lookupRxNorm(drugName: string): Promise<RxNormLookupResult> {
  try {
    const cleanName = stripDosage(drugName);
    let rxcui: string | null = null;
    let resolvedName: string | null = null;

    const exactRes = await fetch(
      `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(cleanName)}&search=2`,
      { signal: AbortSignal.timeout(4000) }
    );

    if (exactRes.ok) {
      const exactJson = (await exactRes.json()) as {
        idGroup?: { rxnormId?: string[]; name?: string };
      };
      if (exactJson.idGroup?.rxnormId && exactJson.idGroup.rxnormId.length > 0) {
        rxcui = exactJson.idGroup.rxnormId[0];
        resolvedName = exactJson.idGroup.name ?? cleanName;
      }
    }

    if (!rxcui) {
      const approxRes = await fetch(
        `https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=${encodeURIComponent(cleanName)}&maxEntries=1`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (approxRes.ok) {
        const approxJson = (await approxRes.json()) as {
          approximateGroup?: {
            candidate?: Array<{ rxcui?: string; name?: string }>;
          };
        };
        const candidate = approxJson.approximateGroup?.candidate?.[0];
        if (candidate?.rxcui) {
          rxcui = candidate.rxcui;
          resolvedName = candidate.name ?? cleanName;
        }
      }
    }

    let atcClass: string | null = null;
    if (rxcui) {
      const classRes = await fetch(
        `https://rxnav.nlm.nih.gov/REST/rxclass/class/byRxcui.json?rxcui=${encodeURIComponent(rxcui)}&relaSource=ATC`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (classRes.ok) {
        const classJson = (await classRes.json()) as {
          rxclassDrugInfoList?: {
            rxclassDrugInfo?: Array<{
              rxclassMinConceptItem?: { classId?: string; className?: string };
            }>;
          };
        };
        const firstClass =
          classJson.rxclassDrugInfoList?.rxclassDrugInfo?.[0]
            ?.rxclassMinConceptItem;
        if (firstClass?.classId && firstClass?.className) {
          atcClass = `${firstClass.classId} — ${firstClass.className}`;
        }
      }
    }

    return { rxcui, atcClass, resolvedName };
  } catch {
    return { rxcui: null, atcClass: null, resolvedName: null };
  }
}

interface OpenFdaLookupResult {
  found: boolean;
  interactionExcerpt: string | null;
  pharmClass: string | null;
}

async function lookupOpenFdaLabel(
  genericName: string
): Promise<OpenFdaLookupResult> {
  const cleanName = stripDosage(genericName);
  const queries = [
    `openfda.generic_name:"${cleanName}"`,
    `openfda.substance_name:"${cleanName}"`,
  ];

  for (const query of queries) {
    try {
      const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(query)}&limit=1`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
      if (!res.ok) continue;

      const data = (await res.json()) as {
        results?: Array<{
          drug_interactions?: string[];
          contraindications?: string[];
          boxed_warning?: string[];
          openfda?: { pharm_class_epc?: string[] };
        }>;
      };

      const record = data.results?.[0];
      if (!record) continue;

      const sections: string[] = [];
      if (record.boxed_warning?.[0]) {
        sections.push(`[Boxed Warning]: ${record.boxed_warning[0].slice(0, 450)}`);
      }
      if (record.drug_interactions?.[0]) {
        sections.push(
          `[Drug Interactions]: ${record.drug_interactions[0].slice(0, 1200)}`
        );
      } else if (record.contraindications?.[0]) {
        sections.push(
          `[Contraindications]: ${record.contraindications[0].slice(0, 600)}`
        );
      }

      return {
        found: true,
        interactionExcerpt:
          sections.length > 0 ? sections.join('\n') : null,
        pharmClass: record.openfda?.pharm_class_epc?.[0] ?? null,
      };
    } catch {
      continue;
    }
  }

  return { found: false, interactionExcerpt: null, pharmClass: null };
}

async function resolveDrugProfile(inputName: string): Promise<DrugProfile> {
  const localMatch = findLocalDrugMatch(inputName);
  const queryName = localMatch ? localMatch.inn : stripDosage(inputName);

  const [rxNorm, openFda] = await Promise.all([
    lookupRxNorm(queryName),
    lookupOpenFdaLabel(queryName),
  ]);

  const sources: string[] = [];
  if (localMatch) sources.push('Dược thư QGVN / Danh mục lâm sàng');
  if (rxNorm.rxcui) sources.push('NIH RxNorm');
  if (openFda.found) sources.push('OpenFDA Drug Label');
  if (sources.length === 0) sources.push('Cơ sở tri thức Dược lâm sàng AI');

  return {
    inputName,
    genericName: localMatch?.inn ?? rxNorm.resolvedName ?? queryName,
    vietnameseName: localMatch?.viName ?? queryName,
    rxcui: rxNorm.rxcui,
    atcClass:
      localMatch
        ? `${localMatch.atcCode} — ${localMatch.drugClassVi}`
        : rxNorm.atcClass ?? openFda.pharmClass,
    fdaLabelFound: openFda.found,
    fdaInteractionExcerpt: openFda.interactionExcerpt,
    sources,
  };
}

function normalizeSeverity(value: string | undefined): SeverityLevel {
  const lower = (value ?? '').toLowerCase();
  if (lower.includes('nghiêm trọng') || lower.includes('major') || lower.includes('severe')) {
    return 'Nghiêm trọng';
  }
  if (lower.includes('trung bình') || lower.includes('moderate')) {
    return 'Trung bình';
  }
  return 'Nhẹ';
}

function normalizeMechanismType(value: string | undefined): MechanismCategory {
  const lower = (value ?? '').toLowerCase();
  if (lower.includes('hỗn hợp') || (lower.includes('pk') && lower.includes('pd'))) {
    return 'Hỗn hợp (PK/PD)';
  }
  if (lower.includes('dược lực') || lower.includes('pd')) {
    return 'Dược lực học (PD)';
  }
  return 'Dược động học (PK)';
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/drugs/search', async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.json({ results: PHARMACOPEIA_CATALOG.slice(0, 8) });
      return;
    }

    const lowerQ = q.toLowerCase();
    const localMatches = PHARMACOPEIA_CATALOG.filter(
      (entry) =>
        entry.inn.toLowerCase().includes(lowerQ) ||
        entry.viName.toLowerCase().includes(lowerQ) ||
        entry.drugClassVi.toLowerCase().includes(lowerQ) ||
        entry.brandExamples.some((b) => b.toLowerCase().includes(lowerQ))
    ).slice(0, 8);

    if (localMatches.length >= 4 || q.length < 3) {
      res.json({ results: localMatches });
      return;
    }

    try {
      const rxRes = await fetch(
        `https://rxnav.nlm.nih.gov/REST/approximateTerm.json?term=${encodeURIComponent(q)}&maxEntries=5`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (rxRes.ok) {
        const rxData = (await rxRes.json()) as {
          approximateGroup?: {
            candidate?: Array<{ rxcui?: string; name?: string }>;
          };
        };
        const seen = new Set(localMatches.map((m) => m.inn.toLowerCase()));
        const extra = (rxData.approximateGroup?.candidate ?? [])
          .filter((c) => c.name && !seen.has(c.name.toLowerCase()))
          .slice(0, 4)
          .map((c) => ({
            inn: c.name ?? q,
            viName: c.name ?? q,
            brandExamples: [],
            atcCode: c.rxcui ? `RxCUI ${c.rxcui}` : 'NIH RxNorm',
            drugClassVi: 'Tra cứu từ NIH NLM RxNorm',
            cypRole: 'Dữ liệu chuẩn hóa quốc tế',
          }));
        res.json({ results: [...localMatches, ...extra] });
        return;
      }
    } catch {
      // Fallback gracefully to local pharmacopeia matches
    }

    res.json({ results: localMatches });
  });

  app.post('/api/analyze-interactions', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
        return;
      }

      const body = req.body as { drugs?: unknown; patientContext?: unknown };
      const rawDrugs = Array.isArray(body.drugs)
        ? body.drugs
            .map((d) => String(d).trim())
            .filter((d) => d.length > 0)
        : [];

      const uniqueDrugs: string[] = [];
      const seenNames = new Set<string>();
      for (const drug of rawDrugs) {
        const key = drug.toLowerCase();
        if (!seenNames.has(key)) {
          seenNames.add(key);
          uniqueDrugs.push(drug);
        }
      }

      if (uniqueDrugs.length < 2) {
        res.status(400).json({
          error: 'Vui lòng nhập ít nhất 2 loại thuốc khác nhau để kiểm tra tương tác.',
        });
        return;
      }

      if (uniqueDrugs.length > 12) {
        res.status(400).json({
          error: 'Vui lòng nhập tối đa 12 loại thuốc cho mỗi lần phân tích đơn thuốc.',
        });
        return;
      }

      const patientContext =
        typeof body.patientContext === 'string'
          ? body.patientContext.trim().slice(0, 600)
          : '';

      const drugProfiles = await Promise.all(
        uniqueDrugs.map((drug) => resolveDrugProfile(drug))
      );

      const dbEvidenceBlock = drugProfiles
        .map((profile, idx) => {
          const localInfo = findLocalDrugMatch(profile.inputName);
          return [
            `${idx + 1}. Thuốc nhập: "${profile.inputName}" -> Chuẩn hóa INN: "${profile.genericName}" (${profile.vietnameseName})`,
            `   - RxCUI (NIH RxNorm): ${profile.rxcui ?? 'Chưa tra cứu được mã'}`,
            `   - Phân nhóm ATC/EPC: ${profile.atcClass ?? 'Chưa xác định'}`,
            localInfo ? `   - Đặc điểm chuyển hóa/CYP: ${localInfo.cypRole}` : null,
            profile.fdaInteractionExcerpt
              ? `   - Trích lục nhãn thuốc OpenFDA:\n${profile.fdaInteractionExcerpt}`
              : '   - OpenFDA Label: Không có trích lục trực tiếp, sử dụng kiến thức dược lý chuẩn.',
          ]
            .filter(Boolean)
            .join('\n');
        })
        .join('\n\n');

      const ai = getGeminiClient();
      const prompt = `Hãy đóng vai Dược sĩ lâm sàng hướng dẫn sinh viên Dược phân tích đơn thuốc sau.

BỐI CẢNH LÂM SÀNG BỆNH NHÂN (nếu có):
${patientContext || 'Không có ghi chú lâm sàng bổ sung.'}

DỮ LIỆU ĐỐI CHIẾU TỪ CƠ SỞ DỮ LIỆU DƯỢC LÝ (NIH RxNorm, OpenFDA Drug Label, Dược thư QGVN):
${dbEvidenceBlock}

YÊU CẦU PHÂN TÍCH:
1. Kiểm tra toàn bộ các cặp thuốc có khả năng tương tác thuốc - thuốc tiềm ẩn (hoặc trùng lặp nhóm điều trị đáng chú ý). Nếu hai thuốc thực sự không có tương tác đáng kể trên lâm sàng, không bịa đặt tương tác.
2. Phân loại mức độ nghiêm trọng CHÍNH XÁC theo đúng 3 giá trị tiếng Việt:
   - "Nghiêm trọng" (Chống chỉ định hoặc tương tác mức độ nặng có thể đe dọa tính mạng, gây độc tính nghiêm trọng, cần tránh phối hợp hoặc thay thế thuốc)
   - "Trung bình" (Tương tác có ý nghĩa lâm sàng, cần hiệu chỉnh liều, giãn cách thời gian uống hoặc theo dõi chặt chẽ chỉ số sinh hóa/lâm sàng)
   - "Nhẹ" (Ít ảnh hưởng lâm sàng đáng kể, có thể theo dõi thường quy)
3. Giải thích cơ chế ngắn gọn, súc tích, đúng thuật ngữ dược lý (nêu rõ Dược động học: hấp thu/chelat, ức chế hoặc cảm ứng CYP450, P-gp, thải trừ thận; hoặc Dược lực học: hiệp đồng, đối kháng, cộng hưởng tác dụng không mong muốn như xuất huyết, kéo dài QTc, hội chứng Serotonin, tăng kali máu).
4. Đưa ra khuyến cáo xử trí lâm sàng cụ thể cho sinh viên Dược (thuốc thay thế an toàn hơn, mốc theo dõi INR/Creatinin/Kali/ECG, cách dùng giãn liều).
5. Viết nhận xét tổng quan đơn thuốc và lời khuyên thực hành dược lâm sàng ngắn gọn.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          systemInstruction:
            'Bạn là Tiến sĩ / Dược sĩ lâm sàng giảng dạy tại trường Đại học Dược. Trả lời hoàn toàn bằng tiếng Việt chuẩn xác về thuật ngữ y dược, ngắn gọn, khoa học, dựa trên bằng chứng từ NIH RxNorm, OpenFDA Drug Label, Dược thư Quốc gia Việt Nam và Lexicomp/Stockley. Không tự tạo dữ liệu giả nếu không có tương tác.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              interactions: {
                type: Type.ARRAY,
                description:
                  'Danh sách các tương tác thuốc tiềm ẩn được phát hiện, sắp xếp từ Nghiêm trọng đến Nhẹ.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    drugA: {
                      type: Type.STRING,
                      description: 'Tên thuốc thứ nhất theo chuẩn INN hoặc tên Việt hóa',
                    },
                    drugB: {
                      type: Type.STRING,
                      description: 'Tên thuốc thứ hai theo chuẩn INN hoặc tên Việt hóa',
                    },
                    severity: {
                      type: Type.STRING,
                      description: 'Chỉ chọn một trong 3 giá trị: Nghiêm trọng, Trung bình, Nhẹ',
                    },
                    mechanismType: {
                      type: Type.STRING,
                      description:
                        'Chỉ chọn một trong 3 giá trị: Dược động học (PK), Dược lực học (PD), Hỗn hợp (PK/PD)',
                    },
                    pathway: {
                      type: Type.STRING,
                      description:
                        'Tóm tắt đích tác động trong 4-10 từ, ví dụ: Ức chế CYP2C9 · Cộng hưởng chống đông',
                    },
                    mechanismSummary: {
                      type: Type.STRING,
                      description:
                        'Giải thích cơ chế tương tác ngắn gọn, rõ ràng trong 2-3 câu cho sinh viên Dược.',
                    },
                    clinicalConsequence: {
                      type: Type.STRING,
                      description:
                        'Hậu quả hoặc biến cố lâm sàng tiềm ẩn trên người bệnh (1-2 câu).',
                    },
                    management: {
                      type: Type.STRING,
                      description:
                        'Hướng xử trí và thông số cần theo dõi trong thực hành dược lâm sàng (1-2 câu).',
                    },
                    evidenceSources: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description:
                        'Nguồn đối chiếu dược lý, ví dụ: OpenFDA Drug Label, NIH RxNorm, Dược thư Quốc gia VN, Lexicomp',
                    },
                  },
                  required: [
                    'drugA',
                    'drugB',
                    'severity',
                    'mechanismType',
                    'pathway',
                    'mechanismSummary',
                    'clinicalConsequence',
                    'management',
                    'evidenceSources',
                  ],
                },
              },
              overallAssessment: {
                type: Type.STRING,
                description:
                  'Đánh giá tổng quan mức độ an toàn của đơn thuốc trong 2-3 câu.',
              },
              pharmacistNotes: {
                type: Type.STRING,
                description:
                  'Điểm nhấn học tập / lưu ý thực hành dành riêng cho sinh viên Dược trong 2 câu.',
              },
            },
            required: ['interactions', 'overallAssessment', 'pharmacistNotes'],
          },
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        res.status(502).json({
          error: 'Mô hình AI không trả về dữ liệu phân tích. Vui lòng thử lại.',
        });
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        interactions?: Array<{
          drugA?: string;
          drugB?: string;
          severity?: string;
          mechanismType?: string;
          pathway?: string;
          mechanismSummary?: string;
          clinicalConsequence?: string;
          management?: string;
          evidenceSources?: string[];
        }>;
        overallAssessment?: string;
        pharmacistNotes?: string;
      };

      const severityOrder: Record<SeverityLevel, number> = {
        'Nghiêm trọng': 0,
        'Trung bình': 1,
        'Nhẹ': 2,
      };

      const interactions: DrugInteractionItem[] = (parsed.interactions ?? [])
        .map((item, index) => ({
          id: `ix-${index + 1}`,
          drugPair: [
            item.drugA?.trim() || uniqueDrugs[0],
            item.drugB?.trim() || uniqueDrugs[1],
          ] as [string, string],
          severity: normalizeSeverity(item.severity),
          mechanismType: normalizeMechanismType(item.mechanismType),
          pathway: item.pathway?.trim() || 'Tương tác dược lý lâm sàng',
          mechanismSummary:
            item.mechanismSummary?.trim() ||
            'Cần xem xét tương tác dược động học hoặc dược lực học giữa hai hoạt chất.',
          clinicalConsequence:
            item.clinicalConsequence?.trim() ||
            'Có thể làm thay đổi hiệu quả điều trị hoặc tăng nguy cơ tác dụng không mong muốn.',
          management:
            item.management?.trim() ||
            'Theo dõi đáp ứng lâm sàng và cân nhắc điều chỉnh phác đồ nếu cần.',
          evidenceSources:
            Array.isArray(item.evidenceSources) && item.evidenceSources.length > 0
              ? item.evidenceSources
              : ['OpenFDA Drug Label', 'Dược thư Quốc gia Việt Nam'],
        }))
        .sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

      const severeCount = interactions.filter(
        (i) => i.severity === 'Nghiêm trọng'
      ).length;
      const moderateCount = interactions.filter(
        (i) => i.severity === 'Trung bình'
      ).length;
      const minorCount = interactions.filter((i) => i.severity === 'Nhẹ').length;

      const consultedSet = new Set<string>([
        'Dược thư Quốc gia Việt Nam (Tham chiếu lâm sàng)',
        'Phân tích Dược sĩ Lâm sàng AI',
      ]);
      if (drugProfiles.some((d) => d.rxcui !== null)) {
        consultedSet.add('NIH NLM RxNorm / RxClass API');
      }
      if (drugProfiles.some((d) => d.fdaLabelFound)) {
        consultedSet.add('OpenFDA Drug Label Database');
      }

      const result: InteractionAnalysisResult = {
        normalizedDrugs: drugProfiles.map((d) => ({
          ...d,
          fdaInteractionExcerpt: d.fdaInteractionExcerpt
            ? `${d.fdaInteractionExcerpt.slice(0, 320)}...`
            : null,
        })),
        interactions,
        summary: {
          totalDrugsAnalyzed: drugProfiles.length,
          totalPairsChecked:
            (drugProfiles.length * (drugProfiles.length - 1)) / 2,
          severeCount,
          moderateCount,
          minorCount,
          overallAssessment:
            parsed.overallAssessment?.trim() ||
            'Đã hoàn tất rà soát tương tác giữa các thuốc trong đơn.',
          pharmacistNotes:
            parsed.pharmacistNotes?.trim() ||
            'Luôn đánh giá chức năng gan, thận và chỉ số xét nghiệm nền trước khi hiệu chỉnh đơn thuốc.',
        },
        databasesConsulted: Array.from(consultedSet),
        medicalDisclaimer: MANDATORY_MEDICAL_DISCLAIMER,
        analyzedAt: new Date().toISOString(),
      };

      res.json(result);
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj.status === 'number' ? errObj.status : 500;
      const message =
        errObj.message || 'Đã xảy ra lỗi khi phân tích tương tác thuốc.';

      if (status === 403 || status === 400) {
        res.status(status).json({
          error: `Lỗi xác thực API phân tích (${status}). Vui lòng kiểm tra GEMINI_API_KEY trong Settings > Secrets. Chi tiết: ${message}`,
        });
        return;
      }

      res.status(500).json({
        error: `Không thể hoàn tất phân tích tương tác thuốc: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PharmaCheck server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();

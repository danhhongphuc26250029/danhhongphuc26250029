export type SeverityLevel = 'Nghiêm trọng' | 'Trung bình' | 'Nhẹ';

export type MechanismCategory =
  | 'Dược động học (PK)'
  | 'Dược lực học (PD)'
  | 'Hỗn hợp (PK/PD)';

export interface DrugProfile {
  inputName: string;
  genericName: string;
  vietnameseName: string;
  rxcui: string | null;
  atcClass: string | null;
  fdaLabelFound: boolean;
  fdaInteractionExcerpt: string | null;
  sources: string[];
}

export interface DrugInteractionItem {
  id: string;
  drugPair: [string, string];
  severity: SeverityLevel;
  mechanismType: MechanismCategory;
  pathway: string;
  mechanismSummary: string;
  clinicalConsequence: string;
  management: string;
  evidenceSources: string[];
}

export interface InteractionSummary {
  totalDrugsAnalyzed: number;
  totalPairsChecked: number;
  severeCount: number;
  moderateCount: number;
  minorCount: number;
  overallAssessment: string;
  pharmacistNotes: string;
}

export interface InteractionAnalysisResult {
  normalizedDrugs: DrugProfile[];
  interactions: DrugInteractionItem[];
  summary: InteractionSummary;
  databasesConsulted: string[];
  medicalDisclaimer: string;
  analyzedAt: string;
}

export interface PharmacopeiaEntry {
  inn: string;
  viName: string;
  brandExamples: string[];
  atcCode: string;
  drugClassVi: string;
  cypRole: string;
}

export interface ClinicalCasePreset {
  id: string;
  title: string;
  specialty: string;
  patientContext: string;
  drugs: string[];
  learningFocus: string;
}

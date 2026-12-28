export type Verdict = "RED" | "AMBER" | "GREEN";

export type InputMode = "audio" | "image" | "text";

export type PreferredLang = "en" | "te" | "hi";

export interface TriageResult {
  verdict: Verdict;
  scam_type: string;
  confidence: number;
  headline: string;
  reasons: string[];
  do_now: string[];
  spoken_te: string;
  spoken_hi: string;
  matched_entities: string[];
  complaint_summary: string;
  escalated: boolean;
  model_used: string;
  input_mode: InputMode;
  checked_at: string;
}

export interface TriageRequestBody {
  inputType: InputMode;
  text?: string;
  mediaBase64?: string;
  mediaMimeType?: string;
  lang?: PreferredLang;
}

export interface HistoryEntry {
  id: string;
  snippet: string;
  inputMode: InputMode;
  result: TriageResult;
}

export type HelplineCategory = "emergency" | "bank" | "upi" | "government";

export interface HelplineEntry {
  id: string;
  name: string;
  shortName: string;
  number: string;
  displayNumber: string;
  category: HelplineCategory;
  note: string;
  keywords: string[];
  website?: string;
}

export interface TrustedContact {
  name: string;
  phone: string;
}

export interface DemoClipMeta {
  id: string;
  label: string;
  category: string;
  description: string;
}


export interface SummarizeRequest {
  text: string;
  numSentences: number;
  method: 'tfidf' | 'frequency' | 'textrank';
}

export interface SentenceScore {
  index: number;
  score: number;
}

export interface Keyword {
  word: string;
  score: number;
}

export interface Entities {
  people: string[];
  places: string[];
  organizations: string[];
  numbers: string[];
}

export interface ReadabilityScore {
  readingEase: number;
  easeLabel: string;
  gradeLevel: number;
  avgWordsPerSentence: number;
  avgSyllablesPerWord: number;
}

export interface Readability {
  original: ReadabilityScore | null;
  summary: ReadabilityScore | null;
}

export interface TextStats {
  originalWords: number;
  originalSentences: number;
  summaryWords: number;
  summarySentences: number;
  compressionRatio: number;
  readingTimeOriginal: number;
  readingTimeSummary: number;
}

export interface SummarizeResult {
  summary: string;
  summarySentences: string[];
  scores: SentenceScore[];
  stats: TextStats;
  keywords: Keyword[];
  entities: Entities;
  readability: Readability;
  method: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface ApiError {
  success: false;
  error?: string;
  errors?: { field: string; message: string }[];
}

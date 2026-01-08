
export enum ProcessingStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED'
}

export interface ScannedFile {
  id: string;
  file: File;
  previewUrl: string;
  status: ProcessingStatus;
  extractedText?: string;
  error?: string;
  progress: number;
}

export interface ExtractionResult {
  text: string;
  confidence?: number;
}

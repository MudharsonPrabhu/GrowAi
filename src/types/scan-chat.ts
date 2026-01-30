// Types for Scan-Chat Integration

export interface ScanContext {
  id: string;
  diseaseName: string;
  diseaseType: string;
  severity: string | null; // mild, moderate, severe, or null if missing
  crop: string | null; // plant_name
  confidence: number | null; // 0-100
  imageUrl: string | null;
  location: string | null;
  weather: string; // defaults to "Unknown" if missing
  timestamp: string; // ISO string
  symptoms: string[] | null;
}

export interface FollowUpAnswers {
  plantsAffected: '1-10' | '10-50' | '>50' | 'not_sure';
  spreadingFast: 'yes' | 'no' | 'not_sure';
  growthStage: 'seedling' | 'vegetative' | 'flowering' | 'fruiting' | 'maturity' | 'not_sure';
}

export interface ChatMessageMetadata {
  scanId?: string;
  scanContext?: ScanContext;
  followUpAnswers?: FollowUpAnswers;
}

export interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  type?: 'text' | 'image';
  metadata?: ChatMessageMetadata;
}

// Map database row to ScanContext
export function mapDatabaseScanToContext(row: any, weather?: string | null): ScanContext {
  return {
    id: row.id,
    diseaseName: row.disease_name || 'Unknown Disease',
    diseaseType: row.disease_type || 'unknown',
    severity: row.severity_level || null,
    crop: row.plant_name || null,
    confidence: row.confidence_score ? Number(row.confidence_score) : null,
    imageUrl: row.image_url || null,
    location: null, // Will be populated from user profile
    weather: weather || 'Unknown',
    timestamp: row.created_at || new Date().toISOString(),
    symptoms: row.symptoms_detected || null,
  };
}

// Format follow-up answers for display
export function formatFollowUpAnswer(key: keyof FollowUpAnswers, value: string): string {
  const labels: Record<string, Record<string, string>> = {
    plantsAffected: {
      '1-10': '1-10 plants',
      '10-50': '10-50 plants',
      '>50': 'More than 50 plants',
      'not_sure': 'Not sure',
    },
    spreadingFast: {
      'yes': 'Yes',
      'no': 'No',
      'not_sure': 'Not sure',
    },
    growthStage: {
      'seedling': 'Seedling',
      'vegetative': 'Vegetative',
      'flowering': 'Flowering',
      'fruiting': 'Fruiting/Grain filling',
      'maturity': 'Maturity/Harvest',
      'not_sure': 'Not sure',
    },
  };
  return labels[key]?.[value] || value;
}

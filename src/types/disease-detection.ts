// Types for disease detection

export interface DiseaseResult {
    diseaseName: string;
    confidence: number; // 0-1
    severityScore: number; // 0-100
    severityLabel: 'Low' | 'Medium' | 'High';
    likelyCauses: string[];
    immediateActions: string[];
    monitoringTips: string[];
    rescanInDays: number;
    disclaimers: string[];
    scanId?: string;
    provider?: string;
    model?: string;
}

export interface DiseaseError {
    error: {
        code: string;
        message: string;
        detail?: string;
    };
}

export interface StoredScan {
    id: string;
    diseaseName: string;
    confidence: number;
    severityScore: number;
    severityLabel: 'Low' | 'Medium' | 'High';
    imageUrl?: string;
    imageData?: string; // base64 for localStorage
    createdAt: string;
    cropHint?: string;
    result: DiseaseResult;
}

// File validation
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

export function validateImageFile(file: File): { valid: boolean; error?: string } {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        return { valid: false, error: 'Image must be JPEG, PNG, or WebP format' };
    }
    if (file.size > MAX_IMAGE_SIZE) {
        return { valid: false, error: 'Image must be less than 10MB' };
    }
    return { valid: true };
}

// Local storage for scans (fallback when Supabase fails)
const SCANS_STORAGE_KEY = 'grow-smart-disease-scans';
const MAX_STORED_SCANS = 20;

export function getStoredScans(): StoredScan[] {
    try {
        const data = localStorage.getItem(SCANS_STORAGE_KEY);
        if (!data) return [];
        return JSON.parse(data);
    } catch {
        return [];
    }
}

export function storeScanLocally(scan: StoredScan): void {
    const scans = getStoredScans();
    scans.unshift(scan);
    // Keep only the most recent scans
    const trimmedScans = scans.slice(0, MAX_STORED_SCANS);
    localStorage.setItem(SCANS_STORAGE_KEY, JSON.stringify(trimmedScans));
}

export function getScanById(id: string): StoredScan | null {
    const scans = getStoredScans();
    return scans.find(s => s.id === id) || null;
}

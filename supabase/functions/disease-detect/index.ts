import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Response schema for disease detection
interface DiseaseResult {
    diseaseName: string;
    confidence: number; // 0-1
    severityScore: number; // 0-100
    severityLabel: 'Low' | 'Medium' | 'High';
    likelyCauses: string[];
    immediateActions: string[];
    monitoringTips: string[];
    rescanInDays: number;
    disclaimers: string[];
}

// Error response structure
interface ErrorResponse {
    error: {
        code: string;
        message: string;
        detail?: string;
    };
}

// System prompt for disease analysis
const SYSTEM_PROMPT = `You are a plant disease detection assistant for farmers. Analyze the provided plant image and optional context.
Return ONLY valid minified JSON with exactly these keys:
diseaseName, confidence, severityScore, severityLabel, likelyCauses, immediateActions, monitoringTips, rescanInDays, disclaimers.
Rules:
- confidence must be 0..1
- severityScore must be 0..100
- severityLabel must be Low/Medium/High based on severityScore (0-33 Low, 34-66 Medium, 67-100 High)
- immediateActions must NOT include pesticide brand names or exact dosage amounts. General steps only and suggest consulting local agricultural officer for chemical use.
- If not enough evidence or image unclear, set diseaseName="Unknown" with low confidence and explain in disclaimers.
- All arrays must have at least 1 item.
Return ONLY the JSON, no markdown code blocks, no explanation.`;

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        console.log('🔬 Disease Detection (Gemini) - Request received');

        // Get environment variables - Always use Gemini
        const aiProvider = 'gemini'; // Always use Gemini for disease detection
        const geminiApiKeyFromEnv = Deno.env.get('GEMINI_API_KEY');
        const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-2.0-flash-exp';
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY');

        // Parse form data
        const formData = await req.formData();
        const imageFile = formData.get('image') as File | null;
        const cropHint = (formData.get('cropHint') as string) || '';
        const location = (formData.get('location') as string) || '';
        const growthStage = (formData.get('growthStage') as string) || '';
        const language = (formData.get('language') as string) || 'en';
        const userId = (formData.get('userId') as string) || null;

        // Accept API key and model from request body (from user profile)
        const requestApiKey = (formData.get('apiKey') as string) || '';
        const requestModel = (formData.get('model') as string) || '';

        // Get Gemini API key - prioritize request (user profile) over environment
        const geminiApiKey = requestApiKey || geminiApiKeyFromEnv || '';
        const selectedModel = requestModel || geminiModel;

        // Validate image file
        if (!imageFile) {
            return errorResponse('MISSING_FILE', 'No image file provided');
        }

        // Check file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(imageFile.type)) {
            return errorResponse('INVALID_FILE_TYPE', 'Image must be JPEG, PNG, or WebP');
        }

        // Check file size (10MB max)
        const maxSize = 10 * 1024 * 1024;
        if (imageFile.size > maxSize) {
            return errorResponse('FILE_TOO_LARGE', 'Image must be less than 10MB');
        }

        // Read image as base64
        const imageBuffer = await imageFile.arrayBuffer();
        const base64Image = btoa(String.fromCharCode(...new Uint8Array(imageBuffer)));
        const mimeType = imageFile.type;

        console.log(`📸 Processing image: ${imageFile.name}, type: ${mimeType}, size: ${Math.round(imageFile.size / 1024)}KB`);

        // Build user prompt with context
        const contextParts = [];
        if (cropHint) contextParts.push(`Crop hint: ${cropHint}`);
        if (location) contextParts.push(`Location: ${location}`);
        if (growthStage) contextParts.push(`Growth stage: ${growthStage}`);

        const userPrompt = contextParts.length > 0
            ? `Context: ${contextParts.join(', ')}\nAnalyze the image and output JSON now.`
            : 'Analyze the image and output JSON now.';

        console.log(`🤖 Using AI Provider: ${aiProvider} (Gemini)`);

        // Always use Gemini for disease detection
        if (!geminiApiKey || geminiApiKey.trim() === '') {
            return errorResponse('MISSING_API_KEY', 'Gemini API key is required. Please configure your Gemini API key in Settings.');
        }

        const aiResponseText = await callGemini(geminiApiKey, selectedModel, base64Image, mimeType, userPrompt);

        console.log('📝 AI Response received, parsing JSON...');

        // Parse the AI response as JSON
        let result: DiseaseResult;
        try {
            result = parseAIResponse(aiResponseText);
        } catch (parseError) {
            console.error('❌ JSON parse failed, attempting repair...');
            // Try to repair the JSON
            try {
                const repairedText = await repairJSON(
                    geminiApiKey,
                    aiProvider,
                    selectedModel,
                    aiResponseText
                );
                result = parseAIResponse(repairedText);
            } catch (repairError) {
                console.error('❌ JSON repair failed:', repairError);
                return errorResponse('PARSE_ERROR', 'Failed to parse AI response', String(parseError));
            }
        }

        // Validate and normalize the result
        result = normalizeResult(result);

        console.log(`✅ Disease detected: ${result.diseaseName} (${Math.round(result.confidence * 100)}% confidence)`);

        // Store scan in database if Supabase is configured
        let scanId: string | null = null;
        if (supabaseUrl && supabaseKey) {
            try {
                scanId = await storeScan(supabaseUrl, supabaseKey, userId, base64Image, mimeType, cropHint, result, aiProvider, selectedModel);
                console.log(`💾 Scan stored with ID: ${scanId}`);
            } catch (storeError) {
                console.error('⚠️ Failed to store scan:', storeError);
                // Continue without storing - not critical
            }
        }

        // Return successful response
        return new Response(JSON.stringify({
            ...result,
            scanId,
            provider: aiProvider,
            model: selectedModel,
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error) {
        console.error('💥 Unexpected error in disease detection:', error);
        return errorResponse('INTERNAL_ERROR', 'Disease detection service temporarily unavailable', String(error));
    }
});

// Call Gemini Vision API
async function callGemini(apiKey: string, model: string, base64Image: string, mimeType: string, userPrompt: string): Promise<string> {
    // Use v1 for Gemini 2.0 (stable), v1beta for experimental/older models
    const apiVersion = model.startsWith('gemini-2.0') ? 'v1' : 'v1beta';
    const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${model}:generateContent?key=${apiKey}`;

    const requestBody = {
        contents: [{
            parts: [
                { text: SYSTEM_PROMPT + '\n\n' + userPrompt },
                {
                    inlineData: {
                        mimeType,
                        data: base64Image
                    }
                }
            ]
        }],
        generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1024,
        }
    };

    const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
    }, 30000);

    if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Gemini API error:', response.status, errorText);
        throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
        throw new Error('Empty response from Gemini');
    }

    return text;
}


// Parse AI response as JSON
function parseAIResponse(text: string): DiseaseResult {
    // Remove markdown code blocks if present
    let cleanText = text.trim();
    if (cleanText.startsWith('```json')) {
        cleanText = cleanText.slice(7);
    } else if (cleanText.startsWith('```')) {
        cleanText = cleanText.slice(3);
    }
    if (cleanText.endsWith('```')) {
        cleanText = cleanText.slice(0, -3);
    }
    cleanText = cleanText.trim();

    return JSON.parse(cleanText);
}

// Attempt to repair malformed JSON using AI
async function repairJSON(apiKey: string, provider: string, model: string, malformedText: string): Promise<string> {
    const repairPrompt = `The following text was supposed to be valid JSON but is malformed. Fix it and return ONLY the corrected JSON:
${malformedText}`;

    // Always use Gemini for JSON repair
    const apiVersion = model.startsWith('gemini-2.0') ? 'v1' : 'v1beta';
    const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${model}:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: [{ text: repairPrompt }] }],
            generationConfig: { temperature: 0, maxOutputTokens: 1024 }
        }),
    });
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

// Normalize and validate the result
function normalizeResult(result: any): DiseaseResult {
    // Ensure confidence is 0-1
    let confidence = Number(result.confidence) || 0;
    if (confidence > 1) confidence = confidence / 100;
    confidence = Math.max(0, Math.min(1, confidence));

    // Ensure severityScore is 0-100
    let severityScore = Number(result.severityScore) || 50;
    severityScore = Math.max(0, Math.min(100, severityScore));

    // Derive severityLabel from severityScore
    let severityLabel: 'Low' | 'Medium' | 'High';
    if (severityScore <= 33) severityLabel = 'Low';
    else if (severityScore <= 66) severityLabel = 'Medium';
    else severityLabel = 'High';

    return {
        diseaseName: String(result.diseaseName || 'Unknown'),
        confidence,
        severityScore,
        severityLabel,
        likelyCauses: ensureArray(result.likelyCauses, ['Unknown cause']),
        immediateActions: ensureArray(result.immediateActions, ['Consult a local agricultural expert']),
        monitoringTips: ensureArray(result.monitoringTips, ['Continue monitoring plant health']),
        rescanInDays: Number(result.rescanInDays) || 7,
        disclaimers: ensureArray(result.disclaimers, [
            'This is an AI-assisted diagnosis and should be verified by an agricultural expert.',
            'For chemical treatments, always consult your local agricultural extension officer.'
        ]),
    };
}

// Ensure value is an array with at least one item
function ensureArray(value: any, defaultValue: string[]): string[] {
    if (Array.isArray(value) && value.length > 0) {
        return value.map(String);
    }
    return defaultValue;
}

// Store scan in Supabase
async function storeScan(
    supabaseUrl: string,
    supabaseKey: string,
    userId: string | null,
    base64Image: string,
    mimeType: string,
    cropHint: string,
    result: DiseaseResult,
    provider: string,
    model: string
): Promise<string> {
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Upload image to storage
    const fileName = `scans/${userId || 'anonymous'}/${Date.now()}.${mimeType.split('/')[1]}`;
    const imageBuffer = Uint8Array.from(atob(base64Image), c => c.charCodeAt(0));

    const { data: uploadData, error: uploadError } = await supabase.storage
        .from('plant-scans')
        .upload(fileName, imageBuffer, {
            contentType: mimeType,
            upsert: false,
        });

    let imageUrl = null;
    if (!uploadError && uploadData) {
        const { data: urlData } = supabase.storage.from('plant-scans').getPublicUrl(fileName);
        imageUrl = urlData?.publicUrl;
    }

    // Save scan record to plant_diseases table
    const severityMap: Record<string, string> = { 'Low': 'mild', 'Medium': 'moderate', 'High': 'severe' };

    const { data, error } = await supabase
        .from('plant_diseases')
        .insert({
            user_id: userId || null,
            plant_name: cropHint || null,
            disease_type: 'ai_detected',
            disease_name: result.diseaseName,
            confidence_score: Math.round(result.confidence * 100),
            severity_level: severityMap[result.severityLabel] || 'moderate',
            image_url: imageUrl,
            symptoms_detected: result.likelyCauses,
        })
        .select('id')
        .single();

    if (error) {
        console.error('Database insert error:', error);
        throw error;
    }

    return data.id;
}

// Fetch with timeout
async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
        });
        return response;
    } finally {
        clearTimeout(timeoutId);
    }
}

// Create standardized error response
function errorResponse(code: string, message: string, detail?: string): Response {
    const body: ErrorResponse = {
        error: { code, message, detail }
    };
    return new Response(JSON.stringify(body), {
        status: code === 'INTERNAL_ERROR' ? 500 : 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
}

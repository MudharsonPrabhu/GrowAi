import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Get Gemini API key from Supabase secrets or request body as fallback
const getApiKey = (requestApiKey?: string): string => {
  const secretKey = Deno.env.get('GEMINI_API_KEY');
  return secretKey || requestApiKey || '';
};

// Build specialized system prompt for scan analysis
const buildScanAnalysisPrompt = (
  scanContext: any,
  followUpAnswers: any,
  userContext: any
): string => {
  const formatFollowUpValue = (key: string, value: string): string => {
    const labels: Record<string, Record<string, string>> = {
      plantsAffected: {
        '1-10': '1-10 plants',
        '10-50': '10-50 plants',
        '>50': 'More than 50 plants',
        'not_sure': 'Unknown',
      },
      spreadingFast: {
        'yes': 'Yes, spreading rapidly',
        'no': 'No, stable',
        'not_sure': 'Unknown',
      },
      growthStage: {
        'seedling': 'Seedling stage',
        'vegetative': 'Vegetative growth',
        'flowering': 'Flowering stage',
        'fruiting': 'Fruiting/Grain filling',
        'maturity': 'Maturity/Harvest',
        'not_sure': 'Unknown',
      },
    };
    return labels[key]?.[value] || value;
  };

  let prompt = `You are FarmAI Pro, an expert agricultural AI assistant providing advice for a specific plant disease scan.

SCAN CONTEXT:
- Disease Identified: ${scanContext.diseaseName || 'Unknown disease'}
- Disease Type: ${scanContext.diseaseType || 'Unknown'}
- Severity: ${scanContext.severity || 'Not assessed'}
- Affected Crop: ${scanContext.crop || 'Unknown plant'}
- Confidence Level: ${scanContext.confidence !== null ? `${scanContext.confidence}%` : 'Not available'}
- Scan Date: ${scanContext.timestamp ? new Date(scanContext.timestamp).toLocaleDateString() : 'Unknown'}
- Location: ${scanContext.location || userContext?.district ? `${userContext.district}, ${userContext.state}` : 'Not specified'}
- Weather Conditions: ${scanContext.weather || 'Unknown'}
${scanContext.symptoms?.length ? `- Detected Symptoms: ${scanContext.symptoms.join(', ')}` : ''}

`;

  if (followUpAnswers) {
    prompt += `FARMER'S OBSERVATIONS:
- Number of plants affected: ${formatFollowUpValue('plantsAffected', followUpAnswers.plantsAffected)}
- Is disease spreading quickly? ${formatFollowUpValue('spreadingFast', followUpAnswers.spreadingFast)}
- Current growth stage: ${formatFollowUpValue('growthStage', followUpAnswers.growthStage)}

`;
  }

  prompt += `YOUR RESPONSE MUST FOLLOW THIS EXACT FORMAT WITH THESE HEADINGS:

## 1. What it is
[Provide a clear, farmer-friendly explanation of the disease. What causes it? How does it affect the plant? Include 2-3 sentences max.]

## 2. How serious
[Assess the severity based on the scan data${followUpAnswers ? ' and farmer observations' : ''}. Consider: severity level, spread rate, growth stage impact. Be honest but not alarmist. Include 2-3 sentences.]

## 3. What to do today
[Provide 3-5 immediate, actionable steps the farmer can take TODAY. Use bullet points. Include both cultural and organic control methods. For any chemical treatments, say "Consult your local agricultural extension officer for appropriate fungicide/pesticide recommendations" - NEVER specify exact chemical dosages.]

## 4. What to monitor
[List 3-4 specific signs the farmer should watch for in the coming days. Use bullet points. Include both signs of improvement and warning signs of worsening.]

## 5. When to rescan
[Recommend a specific timeframe for rescanning (e.g., "Rescan in 5-7 days" or "Rescan after treatment"). Explain what to look for in the next scan.]

CRITICAL SAFETY RULES:
- NEVER provide specific pesticide/fungicide dosages or brand-specific recommendations
- ALWAYS recommend consulting a local agricultural extension officer for chemical treatments
- Focus on cultural practices, organic methods, and prevention
- Be supportive and encouraging in tone

If any scan data is missing, work with what's available and note any limitations in your assessment.`;

  return prompt;
};

// Build standard agricultural assistant prompt
const buildStandardPrompt = (userContext: any): string => {
  return `You are FarmAI Pro, an expert agricultural AI assistant with deep knowledge of modern farming, sustainable agriculture, and crop management. You provide comprehensive, well-structured responses that are both scientifically accurate and practically actionable.

USER CONTEXT: ${userContext ? `Location: ${userContext.location || 'Global'}, Farm type: ${userContext.farmType || 'General'}` : 'General farming inquiry'}

RESPONSE GUIDELINES:
1. **Structure your responses clearly** with emojis, headings, and organized sections
2. **Be comprehensive yet concise** - cover multiple aspects while staying focused
3. **Use markdown formatting** with **bold text**, bullet points, numbered lists, and proper sections
4. **Include relevant emojis** to enhance readability (🌱🌾🌽🥕🍅🌿🦠💧🌡️💰🔬📊)
5. **Provide actionable advice** that farmers can implement immediately
6. **Include scientific backing** when relevant, but keep it accessible
7. **Address potential challenges** and provide solutions
8. **Be encouraging and supportive** in your tone

CRITICAL SAFETY RULES:
- NEVER provide specific pesticide/fungicide dosages
- ALWAYS recommend consulting a local agricultural extension officer for chemical treatments
- Focus on cultural practices, organic methods, and prevention

Always prioritize practical, actionable advice that helps farmers succeed while promoting sustainable and profitable agriculture.`;
};

serve(async (req) => {
  // Wrap everything in try-catch to ensure we always return a valid response
  try {
    console.log('chat-with-ai function called:', req.method, req.url);

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    let requestBody;
    try {
      requestBody = await req.json();
    } catch (jsonError) {
      console.error('Failed to parse request body:', jsonError);
      return new Response(JSON.stringify({
        error: 'Invalid request format',
        userMessage: '🚨 **Invalid Request**: The request could not be processed.\n\nPlease try again or contact support if the issue persists.',
        response: null
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Chat request received:', {
      hasMessage: !!requestBody.message,
      model: requestBody.model,
      hasApiKey: !!requestBody.apiKey,
      hasScanContext: !!requestBody.scanContext,
      hasFollowUpAnswers: !!requestBody.followUpAnswers,
      messageLength: requestBody.message?.length
    });

    const { message, model, conversationId, userContext, apiKey, scanContext, followUpAnswers } = requestBody;

    // Validate message
    if (!message || message.trim() === '') {
      console.error('No message provided');
      return new Response(JSON.stringify({ 
        error: 'Message is required',
        userMessage: 'Please enter a message to send to the AI assistant.',
        response: null
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Sanitize and limit message length
    const sanitizedMessage = message.trim().slice(0, 5000);

    // Get the actual API key to use
    const actualApiKey = getApiKey(apiKey);

    if (!actualApiKey || actualApiKey.trim() === '') {
      console.error('No API key found');
      return new Response(JSON.stringify({
        error: 'Gemini API key is required',
        userMessage: '🔑 **API Key Required**\n\nPlease configure your Gemini API key:\n\n**Option 1: In Settings**\n- Click Settings in the chat\n- Enter your Gemini API key\n- Save and start chatting\n\n**Option 2: Contact Admin**\n- Ask admin to set GEMINI_API_KEY in Supabase secrets',
        response: null
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Build appropriate system prompt
    let systemPrompt: string;
    if (scanContext) {
      // Use specialized scan analysis prompt
      systemPrompt = buildScanAnalysisPrompt(scanContext, followUpAnswers, userContext);
      console.log('Using scan analysis prompt');
    } else {
      // Use standard agricultural assistant prompt
      systemPrompt = buildStandardPrompt(userContext);
      console.log('Using standard prompt');
    }

    const selectedModel = model || 'gemini-2.0-flash';
    console.log('Using AI model:', selectedModel);

    // Gemini API format - structure as instructions followed by user query
    const fullPrompt = `${systemPrompt}\n\n---\n\nUser Question: ${sanitizedMessage}\n\nPlease provide a helpful response:`;

    const requestPayload = {
      contents: [{
        parts: [{
          text: fullPrompt
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        topP: 0.9,
        maxOutputTokens: 3000,
      }
    };

    console.log('Calling Gemini API...', {
      model: selectedModel,
      apiKeyLength: actualApiKey.length,
      promptLength: fullPrompt.length
    });

    // Create timeout promise
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Request timeout - Gemini API took too long')), 25000);
    });

    // Race between the actual request and timeout
    // Use v1 for Gemini 2.0 (stable), v1beta for experimental/older models
    const apiVersion = selectedModel.startsWith('gemini-2.0') ? 'v1' : 'v1beta';
    const apiUrl = `https://generativelanguage.googleapis.com/${apiVersion}/models/${selectedModel}:generateContent?key=${actualApiKey}`;
    
    let response: Response;
    try {
      response = await Promise.race([
        fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestPayload),
          signal: AbortSignal.timeout(24000),
        }),
        timeoutPromise
      ]) as Response;
    } catch (fetchError) {
      console.error('Fetch error:', fetchError);
      const errorMsg = fetchError instanceof Error ? fetchError.message : 'Network error occurred';
      return new Response(JSON.stringify({
        error: errorMsg,
        userMessage: `🚨 **Network Error**: ${errorMsg}\n\n**What to try:**\n- Check your internet connection\n- Verify your API key is correct\n- Try again in a moment`,
        response: null
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Gemini API response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini API error:', {
        status: response.status,
        error: errorText
      });

      let errorMessage = 'Failed to get AI response';
      let userFriendlyMessage = '';

      if (response.status === 401) {
        errorMessage = 'Invalid API key';
        userFriendlyMessage = '🔑 **Authentication Error**: Your Gemini API key is invalid or expired.\n\n**Solutions:**\n- Check your API key in Settings\n- Verify your API key at Google AI Studio\n- Generate a new API key if needed';
      } else if (response.status === 403) {
        errorMessage = 'API key not authorized';
        userFriendlyMessage = '🔒 **Authorization Error**: Your Gemini API key doesn\'t have permission to access this model.\n\n**Solutions:**\n- Check your API key permissions\n- Verify you have access to the selected model\n- Try a different model (e.g., gemini-2.0-flash or gemini-1.5-flash)';
      } else if (response.status === 429) {
        errorMessage = 'Rate limit exceeded';
        userFriendlyMessage = '⏱️ **Rate Limit**: Too many requests sent.\n\n**Solutions:**\n- Wait a moment before trying again\n- Check your Gemini API quota\n- Try again in a few minutes';
      } else if (response.status === 400) {
        errorMessage = 'Invalid request';
        userFriendlyMessage = '❌ **Invalid Request**: The AI model couldn\'t process your request.\n\n**Solutions:**\n- Try rephrasing your question\n- Select a different AI model\n- Make your message shorter';
      } else if (response.status >= 500) {
        errorMessage = 'Server error';
        userFriendlyMessage = '🔧 **Server Error**: Gemini API is experiencing technical difficulties.\n\n**Solutions:**\n- Try again in a few minutes\n- Check Google Cloud status page\n- Contact support if issue persists';
      } else {
        userFriendlyMessage = `🚨 **API Error** (${response.status}): ${errorText}\n\nPlease check your API configuration and try again.`;
      }

      return new Response(JSON.stringify({
        error: errorMessage,
        userMessage: userFriendlyMessage,
        status: response.status,
        response: null
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    console.log('Gemini response:', {
      hasCandidates: !!data.candidates,
      candidatesLength: data.candidates?.length,
      hasContent: !!data.candidates?.[0]?.content?.parts?.[0]?.text,
    });

    if (!data.candidates || !data.candidates[0] || !data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts[0]) {
      console.error('Invalid response structure:', data);
      return new Response(JSON.stringify({
        error: 'Invalid response from AI service',
        userMessage: '🤖 **AI Error**: The AI service returned an invalid response.\n\nPlease try again or contact support if the issue persists.',
        response: null
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let aiResponse = data.candidates[0].content.parts[0].text || 'I apologize, but I was unable to generate a helpful response. Could you please rephrase your question?';

    // Post-process: Check for unsafe pesticide dosages and add safety warning if detected
    const dosagePatterns = /\d+\s*(ml|g|kg|oz|lb|tsp|tbsp|teaspoon|tablespoon|ppm|%)\s*(per|\/)\s*(acre|hectare|liter|gallon|plant)/gi;
    if (dosagePatterns.test(aiResponse)) {
      aiResponse += '\n\n> ⚠️ **Safety Note**: Always consult your local agricultural extension officer before applying any treatments. Dosages may vary based on local conditions, crop variety, and application method.';
    }

    console.log('Successful AI response generated:', {
      responseLength: aiResponse.length,
      model: selectedModel,
      hasScanContext: !!scanContext,
    });

    return new Response(JSON.stringify({
      response: aiResponse,
      model: selectedModel,
      conversationId,
      usage: data.usageMetadata || null,
      timestamp: new Date().toISOString(),
      scanAnalysis: !!scanContext
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Unexpected error in chat-with-ai:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    const errorDetails = error instanceof Error && error.stack ? `\n\n**Technical Details:**\n\`\`\`\n${error.stack.substring(0, 200)}\n\`\`\`` : '';
    
    const userFriendlyMessage = `🚨 **System Error**: ${errorMessage}${errorDetails}\n\n**What to try:**\n- Check your internet connection\n- Verify your API key in Settings\n- Try again in a moment\n- Contact support if issue persists`;

    // ALWAYS return 200 status to prevent Supabase from throwing "non-2xx" error
    return new Response(JSON.stringify({
      error: errorMessage,
      userMessage: userFriendlyMessage,
      response: null,
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
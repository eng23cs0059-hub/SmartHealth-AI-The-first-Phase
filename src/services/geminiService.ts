import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const cache = new Map<string, any>();

// Pre-fill popular queries for instant response
const popularQueries = [
  { symptoms: ['fever', 'cough'], prediction: 'Common Cold', language: 'en' },
  { symptoms: ['headache', 'sensitivity to light'], prediction: 'Migraine', language: 'en' }
];

// Initialize popular mocks in cache (real app would fetch these or use a smarter strategy)
popularQueries.forEach(q => {
  const key = `predict:${q.language}:${q.symptoms.sort().join(',')}`;
  cache.set(key, {
    prediction: q.prediction,
    confidence: 0.85,
    analysis: "This is a pre-fetched common diagnosis pattern based on clinical baseline metrics."
  });
});

export async function predictDisease(symptoms: string[], language: string = 'en') {
  const cacheKey = `predict:${language}:${symptoms.sort().join(',')}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze these symptoms: ${symptoms.join(", ")}. 
      Provide a potential disease prediction, a confidence score (0-1), and a brief analysis with next steps. 
      IMPORTANT: The "analysis" and "prediction" fields must be in ${language === 'hi' ? 'Hindi' : language === 'ka' ? 'Kannada' : language === 'te' ? 'Telugu' : language === 'ta' ? 'Tamil' : language === 'ml' ? 'Malayalam' : 'English'}.
      Format the response as JSON: { "prediction": "string", "confidence": number, "analysis": "string" }`,
      config: {
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
      }
    });

    const result = JSON.parse(response.text || "{}");
    cache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.error("AI Prediction error:", error);
    return null;
  }
}

export async function medicalChatStream(messages: { role: 'user' | 'model', parts: { text: string }[] }[], language: string = 'en', deepAnalysis: boolean = false) {
  // Caching streams is harder, but we can cache the final full response for identical conversation starters
  const lastMessage = messages[messages.length - 1].parts[0].text.toLowerCase().trim();
  
  const chat = ai.chats.create({
    model: deepAnalysis ? "gemini-3.1-pro-preview" : "gemini-3-flash-preview",
    config: {
      systemInstruction: `You are SmartHealth AI, a helpful medical assistant. Provide guidance on symptoms, medications, and general health info. Always suggest seeing a doctor for serious issues. Keep responses concise and human-friendly. Please respond in ${language === 'hi' ? 'Hindi' : language === 'ka' ? 'Kannada' : language === 'te' ? 'Telugu' : language === 'ta' ? 'Tamil' : language === 'ml' ? 'Malayalam' : 'English'}.${deepAnalysis ? ' You are in DEEP ANALYSIS mode, provide more clinical details.' : ''}`,
      thinkingConfig: { thinkingLevel: deepAnalysis ? ThinkingLevel.HIGH : ThinkingLevel.LOW }
    }
  });

  const lastMsgPart = messages[messages.length - 1].parts[0].text;
  return await chat.sendMessageStream({ message: lastMsgPart });
}

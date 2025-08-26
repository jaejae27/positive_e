
import { GoogleGenAI, Type } from "@google/genai";

// This function acts as a serverless function handler (e.g., on Vercel).
export default async function handler(req, res) {
    // Only allow POST requests
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
        const { name, filledShortcomings } = req.body;

        if (!name || !filledShortcomings || !Array.isArray(filledShortcomings) || filledShortcomings.length === 0) {
            return res.status(400).json({ error: 'Name and shortcomings are required.' });
        }
        
        if (!process.env.API_KEY) {
            console.error('API_KEY is not set in environment variables.');
            return res.status(500).json({ error: 'API key is not configured on the server.' });
        }

        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

        const systemInstruction = `You are a psychological analyst for elementary school students. Your task is to reframe a student's stated shortcomings into positive strengths. You must respond with only a valid JSON object, without any markdown formatting like \`\`\`json.`;

        const userPrompt = `Analyze the student named "${name}" with the following shortcomings: ${JSON.stringify(filledShortcomings)}.
Generate a JSON object with two keys:
1. "strength_summary": A string summarizing the student's overall strength in Korean.
2. "results": An array of objects. Each object must correspond to one shortcoming and have three keys: "affirmation" (a positive affirmation in Korean), "explanation" (an explanation of how the shortcoming is a strength in Korean), and "growth_tip" (a practical tip for growth in Korean).`;
        
        const result = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: userPrompt,
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                thinkingConfig: { thinkingBudget: 0 },
            },
        });

        let jsonText = result.text.trim();
        
        // Handle potential markdown code blocks before parsing
        if (jsonText.startsWith("```json")) {
            jsonText = jsonText.slice(7, -3).trim();
        } else if (jsonText.startsWith("```")) {
            jsonText = jsonText.slice(3, -3).trim();
        }

        const data = JSON.parse(jsonText);
        
        res.status(200).json(data);

    } catch (error) {
        console.error('Error in serverless function:', error);
        if (!res.headersSent) {
            res.status(500).json({ 
                error: 'An internal server error occurred on the API route.',
                details: error.message || String(error)
            });
        }
    }
};
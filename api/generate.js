
const { GoogleGenAI } = require("@google/genai");

// This function acts as a serverless function handler (e.g., on Vercel).
module.exports = async (req, res) => {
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

        const systemInstruction = `You are a psychological analyst for elementary school students. Your task is to reframe a student's stated shortcomings into positive strengths. You must strictly output JSON that adheres to the provided schema. Do not output anything else.`;

        const userPrompt = `Analyze the following student and their shortcomings.
- Student Name: ${name}
- Shortcomings: ${JSON.stringify(filledShortcomings)}

Based on these, generate a strength summary, and for each shortcoming, provide a positive affirmation, a detailed explanation, and a practical growth tip.`;

        const responseSchema = {
            type: "OBJECT",
            properties: {
                strength_summary: { type: "STRING" },
                results: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            affirmation: { type: "STRING" },
                            explanation: { type: "STRING" },
                            growth_tip: { type: "STRING" }
                        },
                        required: ["affirmation", "explanation", "growth_tip"]
                    }
                }
            },
            required: ["strength_summary", "results"]
        };
        
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            systemInstruction: systemInstruction,
            contents: userPrompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                thinkingConfig: { thinkingBudget: 0 },
            },
        });

        const responseText = response.text;
        const data = JSON.parse(responseText);
        
        // Send the complete JSON response at once.
        res.status(200).json(data);

    } catch (error) {
        console.error('Error in serverless function:', error);
        res.status(500).json({ 
            error: 'An internal server error occurred on the API route.',
            details: error.message || String(error)
        });
    }
};

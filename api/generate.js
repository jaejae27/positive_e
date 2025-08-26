
const { GoogleGenAI, Type } = require("@google/genai");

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

        const systemInstruction = `You are a psychological analyst for elementary school students. Your task is to reframe a student's stated shortcomings into positive strengths.`;

        const userPrompt = `Analyze the following student and their shortcomings.
- Student Name: ${name}
- Shortcomings: ${JSON.stringify(filledShortcomings)}

Based on these, generate a strength summary, and for each shortcoming, provide a positive affirmation, a detailed explanation, and a practical growth tip.`;
        
        const responseSchema = {
            type: Type.OBJECT,
            properties: {
                strength_summary: {
                    type: Type.STRING,
                    description: "A summary of the student's overall strength."
                },
                results: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            affirmation: {
                                type: Type.STRING,
                                description: "A positive affirmation related to a shortcoming."
                            },
                            explanation: {
                                type: Type.STRING,
                                description: "An explanation of how the shortcoming is a strength."
                            },
                            growth_tip: {
                                type: Type.STRING,
                                description: "A practical tip for growth."
                            }
                        },
                        required: ["affirmation", "explanation", "growth_tip"]
                    }
                }
            },
            required: ["strength_summary", "results"]
        };

        const result = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: userPrompt,
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: responseSchema,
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

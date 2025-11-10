

import { GoogleGenAI, Type } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.warn("API_KEY is not set. Please set the API_KEY environment variable.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY! });

const getBase64Data = (dataUrl: string): string => {
    const parts = dataUrl.split(',');
    return parts.length > 1 ? parts[1] : dataUrl;
};

const fileToGenerativePart = (base64Data: string, mimeType: string) => {
    return {
        inlineData: {
            data: base64Data,
            mimeType,
        },
    };
};

export const verifyFace = async (registeredFaceBase64: string, verificationFaceBase64: string): Promise<{ match: boolean; confidence: number }> => {
    try {
        const registeredFaceData = getBase64Data(registeredFaceBase64);
        const verificationFaceData = getBase64Data(verificationFaceBase64);

        const registeredFacePart = fileToGenerativePart(registeredFaceData, 'image/jpeg');
        const verificationFacePart = fileToGenerativePart(verificationFaceData, 'image/jpeg');

        // A more direct prompt that sets a clear role and instructions for the AI.
        const prompt = `You are a highly accurate AI facial recognition system.
The first image is the student's official profile image from their record.
The second image is a live photo just taken for attendance verification.

Your task is to determine if the person in the live photo is the same person as in the profile image. Be resilient to minor changes in lighting, angle, and facial expression.
Your output must be a JSON object.`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            // A cleaner content structure: images first, then the prompt.
            contents: { parts: [
                registeredFacePart,
                verificationFacePart,
                { text: prompt }
            ]},
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        match: {
                            type: Type.BOOLEAN,
                            description: "True if the faces are a match, false otherwise."
                        },
                        confidence: {
                            type: Type.NUMBER,
                            description: "A confidence score between 0.0 and 1.0 indicating the certainty of the match decision."
                        }
                    },
                    required: ["match", "confidence"]
                }
            }
        });
        
        let jsonString = response.text.trim();
        
        // Clean potential markdown fences from the response
        if (jsonString.startsWith('```json')) {
          jsonString = jsonString.substring(7);
        }
        if (jsonString.endsWith('```')) {
          jsonString = jsonString.slice(0, -3);
        }
        jsonString = jsonString.trim();
        
        const result = JSON.parse(jsonString);

        if (typeof result.match === 'boolean' && typeof result.confidence === 'number') {
            return {
                match: result.match,
                confidence: result.confidence
            };
        } else {
            throw new Error("Invalid JSON structure in Gemini response.");
        }

    } catch (error) {
        console.error("Error verifying face with Gemini:", error);
        // On error, return a non-match result to fail securely.
        return { match: false, confidence: 0 };
    }
};
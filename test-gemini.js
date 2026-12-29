require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function testGemini() {
  try {
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL,
      contents: "Hello STARTHERA. Are you working?"
    });

    console.log("Gemini response:", response.text);

  } catch (error) {
    console.error("Gemini test failed:", error.message);
    console.error("Status:", error.status);
  }
}

testGemini();
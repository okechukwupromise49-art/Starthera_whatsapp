
require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const generateAIResponse = async (message, history = []) => {
  const conversationHistory = history.map((item) => ({
    role: item.sender === "ai" ? "model" : "user",
    parts: [{ text: item.content }]
  }));

  const chat = ai.chats.create({
    model: process.env.GEMINI_MODEL,
    history: conversationHistory,
    config: {
      systemInstruction: `
        You are an intelligent AI customer relationship assistant.

        Your responsibilities:
        - Understand customer needs.
        - Communicate naturally and professionally.
        - Use conversation history to maintain context.
        - Never invent business information.
        - Ask questions when information is missing.
        - Escalate situations requiring human intervention.
      `
    }
  });

  // Retry Gemini when temporary errors occur
  const MAX_RETRIES = 3;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      console.log(`Sending message to Gemini. Attempt ${attempt}`);

      const response = await chat.sendMessage({
        message
      });

      if (!response.text) {
        throw new Error("Gemini returned an empty response.");
      }

      return response.text;

    } catch (error) {
      const status = error.status;

      const temporaryError = [
        429,
        500,
        502,
        503,
        504
      ].includes(status);

      if (!temporaryError || attempt === MAX_RETRIES) {
        console.error("Gemini API failed:", error.message);
        throw error;
      }

      const delay = attempt * 2000;

      console.log(
        `Gemini temporarily unavailable. Retrying in ${delay / 1000} seconds...`
      );

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

module.exports = { generateAIResponse };

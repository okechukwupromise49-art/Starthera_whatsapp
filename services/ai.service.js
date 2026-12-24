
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

  const response = await chat.sendMessage({
    message
  });

  return response.text;
};

module.exports = { generateAIResponse };

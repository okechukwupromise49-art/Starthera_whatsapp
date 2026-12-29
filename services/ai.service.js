
require("dotenv").config();

const startheraKnowledge = require("../Knowledge/starthera-knowledge");
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// Generate normal customer-facing responses
const generateAIResponse = async (message, history = []) => {
  const conversationHistory = history.map((item) => ({
    role: item.sender === "ai" ? "model" : "user",
    parts: [{ text: item.content }]
  }));

  const chat = ai.chats.create({
    model: process.env.GEMINI_MODEL,
    history: conversationHistory,
    config: {
      systemInstruction: startheraKnowledge
    }
  });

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
        429, 500, 502, 503, 504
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

// Identify potential customer leads from conversations
const extractLeadInformation = async (message, history = []) => {
  const conversation = history.map((item) => {
    const speaker =
      item.sender === "ai" ? "STARTHERA Assistant" : "Customer";

    return `${speaker}: ${item.content}`;
  }).join("\n");

  const prompt = `
You are a lead qualification assistant for STARTHERA GROUP.

Analyse the following customer conversation.

CONVERSATION:
${conversation}

LATEST CUSTOMER MESSAGE:
${message}

Determine whether the customer has shown genuine interest in
a STARTHERA service or has described a project they may want
STARTHERA to undertake.

Return a JSON object with exactly these fields:

{
  "isLead": false,
  "service": "",
  "projectDescription": "",
  "budget": "",
  "timeline": "",
  "notes": ""
}

RULES:

1. Set isLead to true when the customer expresses genuine
   interest in a service, requests a quotation, describes a
   project, or wants to discuss hiring STARTHERA.

2. Ordinary greetings, casual conversations and general
   questions without genuine project interest are not leads.

3. Only extract information actually provided by the customer
   or clearly established in the conversation.

4. Do not invent a budget, timeline or project requirement.

5. The service should match one of STARTHERA's actual services
   whenever possible.

6. If a detail is unknown, return an empty string.

7. Keep projectDescription and notes concise.

8. Return valid JSON only. Do not include Markdown or explanations.
`;

  try {
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    if (!response.text) {
      throw new Error("Gemini returned empty lead information.");
    }

    const leadData = JSON.parse(response.text);

    return {
      isLead: leadData.isLead === true,
      service: leadData.service || "",
      projectDescription: leadData.projectDescription || "",
      budget: leadData.budget || "",
      timeline: leadData.timeline || "",
      notes: leadData.notes || ""
    };

  } catch (error) {
    console.error(
      "Lead information extraction failed:",
      error.message
    );

    throw error;
  }
};

module.exports = {
  generateAIResponse,
  extractLeadInformation
};


const { generateAIResponse } = require("../services/ai.service");

const {
  findOrCreateCustomer,
  findOrCreateConversation,
  saveMessage,
  getConversationHistory
} = require("../services/conversation.services");

const getAgentStatus = (req, res) => {
  res.status(200).json({
    success: true,
    agent: "Autonomous Customer Agent",
    status: "active"
  });
};

const sendMessage = async (req, res) => {
  try {
    const { message, businessId, customer } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message is required."
      });
    }

    if (!businessId || !customer || !customer.phone) {
      return res.status(400).json({
        success: false,
        message: "Business ID and customer phone are required."
      });
    }

    // 1. Find or create customer
    const customerRecord = await findOrCreateCustomer(
      businessId,
      customer
    );

    // 2. Find or create conversation
    const conversation = await findOrCreateConversation(
      businessId,
      customerRecord._id
    );

    // 3. Save incoming message
    await saveMessage(
      businessId,
      conversation._id,
      "customer",
      message.trim()
    );

    // 4. Retrieve conversation history
    const history = await getConversationHistory(
      businessId,
      conversation._id,
      20
    );

    // 5. Generate Gemini response
    const reply = await generateAIResponse(
      message.trim(),
      history.slice(0, -1)
    );

    // 6. Save AI response
    await saveMessage(
      businessId,
      conversation._id,
      "ai",
      reply
    );

    return res.status(200).json({
      success: true,
      customerId: customerRecord._id,
      conversationId: conversation._id,
      reply
    });

  } catch (error) {
    console.error("Agent Controller Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process customer message."
    });
  }
};

module.exports = {
  getAgentStatus,
  sendMessage
};

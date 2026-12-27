
const {
  findOrCreateCustomer,
  findOrCreateConversation,
  saveMessage,
  getConversationHistory
} = require("../services/conversation.services");

const { generateAIResponse } = require("../services/ai.service");

const { sendWhatsAppMessage } = require("../services/whatsapp.services");

// Meta webhook verification
const verifyWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (
    mode === "subscribe" &&
    token === process.env.WHATSAPP_VERIFY_TOKEN
  ) {
    console.log("WhatsApp webhook verified!");
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
};

// Process an incoming customer message
const processIncomingMessage = async (
  message,
  contact,
  businessId
) => {
  try {
    // We currently support text messages only.
    if (message.type !== "text") {
      console.log("Unsupported message type:", message.type);
      return;
    }

    const customerMessage = message.text?.body?.trim();

    if (!customerMessage) return;

    const phone = message.from;

    console.log("Processing customer message:", customerMessage);

    // 1. Find or create customer
    const customerRecord = await findOrCreateCustomer(
      businessId,
      {
        name: contact?.profile?.name || "",
        phone
      }
    );

    // 2. Find or create conversation
    const conversation = await findOrCreateConversation(
      businessId,
      customerRecord._id
    );

    // 3. Save customer message
    await saveMessage(
      businessId,
      conversation._id,
      "customer",
      customerMessage
    );

    // 4. Get conversation history
    const history = await getConversationHistory(
      businessId,
      conversation._id,
      20
    );

    // 5. Generate Gemini response
    const reply = await generateAIResponse(
      customerMessage,
      history.slice(0, -1)
    );

    if (!reply) {
      throw new Error("Gemini returned an empty response.");
    }

    // 6. Send response to customer's WhatsApp
    await sendWhatsAppMessage(phone, reply);

    // 7. Save AI response
    await saveMessage(
      businessId,
      conversation._id,
      "ai",
      reply
    );

    console.log("AI reply successfully sent to:", phone);
    console.log("AI reply:", reply);

  } catch (error) {
    console.error("AI WhatsApp processing error:", error);
  }
};

// Receive WhatsApp webhook events
const receiveWebhook = (req, res) => {
  try {
    const body = req.body;

    if (body.object !== "whatsapp_business_account") {
      return res.sendStatus(404);
    }

    const entries = body.entry || [];

    const incomingMessages = [];

    for (const entry of entries) {
      const businessId = entry.id;
      const changes = entry.changes || [];

      for (const change of changes) {
        const value = change.value || {};

        // Customer messages
        const messages = value.messages || [];
        const contacts = value.contacts || [];

        for (const message of messages) {
          const contact = contacts.find(
            item => item.wa_id === message.from
          );

          incomingMessages.push({
            message,
            contact,
            businessId
          });
        }

        // Delivery and sent status updates
        const statuses = value.statuses || [];

        for (const status of statuses) {
          console.log(
            "WhatsApp delivery status:",
            status.status,
            status.recipient_id
          );
        }
      }
    }

    // Acknowledge Meta immediately
    res.sendStatus(200);

    // Process messages after acknowledging the webhook
    for (const item of incomingMessages) {
      processIncomingMessage(
        item.message,
        item.contact,
        item.businessId
      );
    }

  } catch (error) {
    console.error("Webhook error:", error);
    return res.sendStatus(500);
  }
};

module.exports = {
  verifyWebhook,
  receiveWebhook
};

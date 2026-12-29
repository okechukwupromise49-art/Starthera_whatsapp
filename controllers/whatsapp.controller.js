
const Business = require("../models/Business");

const {
  findOrCreateCustomer,
  findOrCreateConversation,
  saveMessage,
  getConversationHistory
} = require("../services/conversation.services");



const {
  createOrUpdateLead
} = require("../services/lead.service");

const {
  generateAIResponse,
  extractLeadInformation
} = require("../services/ai.service");

const { sendWhatsAppMessage } = require("../services/whatsapp.service");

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

// Find or create the business using Meta's WhatsApp Business Account ID
const findOrCreateBusiness = async (whatsappBusinessAccountId, phoneNumberId) => {
  const business = await Business.findOneAndUpdate(
    { whatsappBusinessAccountId },
    {
      $set: {
        whatsappPhoneNumberId: phoneNumberId || ""
      },
      $setOnInsert: {
        name: "STARTHERA Group"
      }
    },
    {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
  );

  return business;
};

// Process an incoming customer message
const processIncomingMessage = async (
  message,
  contact,
  whatsappBusinessAccountId,
  phoneNumberId
) => {
  try {
    if (message.type !== "text") {
      console.log("Unsupported message type:", message.type);
      return;
    }

    const customerMessage = message.text?.body?.trim();

    if (!customerMessage) return;

    const phone = message.from;

    console.log("Processing customer message:", customerMessage);

    // 1. Find or create the business
    const business = await findOrCreateBusiness(
      whatsappBusinessAccountId,
      phoneNumberId
    );

    // Use MongoDB's internal ObjectId from this point onward
    const businessId = business._id;

    console.log("Business record:", businessId);

    // 2. Find or create customer
    const customerRecord = await findOrCreateCustomer(
      businessId,
      {
        name: contact?.profile?.name || "",
        phone
      }
    );

    // 3. Find or create conversation
    const conversation = await findOrCreateConversation(
      businessId,
      customerRecord._id
    );

    // 4. Save customer message
    await saveMessage(
      businessId,
      conversation._id,
      "customer",
      customerMessage
    );

    
    // 5. Get conversation history
    const history = await getConversationHistory(
      businessId,
      conversation._id,
      20
    );

    // Exclude the latest message because it is passed separately
    const previousHistory = history.slice(0, -1);

    // 6. Generate Gemini response
    const reply = await generateAIResponse(
      customerMessage,
      previousHistory
    );

    if (!reply) {
      throw new Error("Gemini returned an empty response.");
    }

    // 7. Send response to customer's WhatsApp
    await sendWhatsAppMessage(phone, reply);

    // 8. Save AI response
    await saveMessage(
      businessId,
      conversation._id,
      "ai",
      reply
    );

    console.log("AI reply successfully sent to:", phone);
    console.log("AI reply:", reply);

   
    // 9. Identify and save potential customer lead
    try {
      const leadInformation = await extractLeadInformation(
        customerMessage,
        previousHistory
      );

      if (leadInformation.isLead) {
        const lead = await createOrUpdateLead({
          businessId,
          customerId: customerRecord._id,
          conversationId: conversation._id,
          service: leadInformation.service,
          projectDescription: leadInformation.projectDescription,
          budget: leadInformation.budget,
          timeline: leadInformation.timeline,
          notes: leadInformation.notes
        });

        console.log("Customer lead saved:", lead._id);
      } else {
        console.log("No qualified lead identified.");
      }

    } catch (leadError) {
      console.error(
        "Lead processing failed:",
        leadError.message
      );
    }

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
      const whatsappBusinessAccountId = entry.id;
      const changes = entry.changes || [];

      for (const change of changes) {
        const value = change.value || {};

        const messages = value.messages || [];
        const contacts = value.contacts || [];

        for (const message of messages) {
          const contact = contacts.find(
            item => item.wa_id === message.from
          );

          incomingMessages.push({
            message,
            contact,
            whatsappBusinessAccountId,
            phoneNumberId: value.metadata?.phone_number_id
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

    // Process incoming messages
    for (const item of incomingMessages) {
      processIncomingMessage(
        item.message,
        item.contact,
        item.whatsappBusinessAccountId,
        item.phoneNumberId
      );
    }

  } catch (error) {
    console.error("Webhook error:", error);

    if (!res.headersSent) {
      return res.sendStatus(500);
    }
  }
};

module.exports = {
  verifyWebhook,
  receiveWebhook
};

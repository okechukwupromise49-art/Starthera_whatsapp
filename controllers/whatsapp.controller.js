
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
  extractLeadInformation,
  detectHumanHandover
} = require("../services/ai.service");

const {
  requestHumanHandover
} = require("../services/handover.service");

const {
  sendWhatsAppMessage
} = require("../services/whatsapp.service");


// ==========================================
// 1. META WEBHOOK VERIFICATION
// ==========================================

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


// ==========================================
// 2. FIND OR CREATE BUSINESS
// ==========================================

const findOrCreateBusiness = async (
  whatsappBusinessAccountId,
  phoneNumberId
) => {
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


// ==========================================
// 3. PROCESS INCOMING CUSTOMER MESSAGE
// ==========================================

const processIncomingMessage = async (
  message,
  contact,
  whatsappBusinessAccountId,
  phoneNumberId
) => {
  try {

    // Only process text messages for now
    if (message.type !== "text") {
      console.log(
        "Unsupported message type:",
        message.type
      );

      return;
    }

    const customerMessage = message.text?.body?.trim();

    if (!customerMessage) return;

    const phone = message.from;

    console.log(
      "Processing customer message:",
      customerMessage
    );


    // STEP 1: Find or create business

    const business = await findOrCreateBusiness(
      whatsappBusinessAccountId,
      phoneNumberId
    );

    const businessId = business._id;

    console.log("Business record:", businessId);


    // STEP 2: Find or create customer

    const customerRecord = await findOrCreateCustomer(
      businessId,
      {
        name: contact?.profile?.name || "",
        phone
      }
    );


    // STEP 3: Find or create conversation

    const conversation = await findOrCreateConversation(
      businessId,
      customerRecord._id
    );


    // STEP 4: Save incoming customer message

    await saveMessage(
      businessId,
      conversation._id,
      "customer",
      customerMessage
    );


    // STEP 5: Get conversation history

    const history = await getConversationHistory(
      businessId,
      conversation._id,
      20
    );

    // Exclude latest message because it is passed separately
    const previousHistory = history.slice(0, -1);


    // STEP 6: Check whether a human is already handling
    // this conversation

    if (
      conversation.status === "HUMAN_HANDOVER" ||
      conversation.assignedTo === "human"
    ) {
      console.log(
        "Human is handling this conversation. AI reply skipped."
      );

      return;
    }


    // STEP 7: Detect whether human assistance is needed

    const handover = await detectHumanHandover(
      customerMessage,
      previousHistory
    );

    if (handover.needsHuman) {

      console.log(
        "Human assistance requested:",
        handover.reason
      );

      await requestHumanHandover({
        businessId,
        conversationId: conversation._id,
        customer: customerRecord,
        reason: handover.reason
      });

      console.log(
        "Conversation successfully transferred to human."
      );

      return;
    }


    // STEP 8: Generate AI response

    const reply = await generateAIResponse(
      customerMessage,
      previousHistory
    );

    if (!reply) {
      throw new Error(
        "Gemini returned an empty response."
      );
    }


    // STEP 9: Send AI response to customer's WhatsApp

    await sendWhatsAppMessage(
      phone,
      reply
    );


    // STEP 10: Save AI response in MongoDB

    await saveMessage(
      businessId,
      conversation._id,
      "ai",
      reply
    );

    console.log(
      "AI reply successfully sent to:",
      phone
    );

    console.log("AI reply:", reply);


    // STEP 11: Extract and save potential customer lead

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
          projectDescription:
            leadInformation.projectDescription,
          budget: leadInformation.budget,
          timeline: leadInformation.timeline,
          notes: leadInformation.notes
        });

        console.log(
          "Customer lead saved:",
          lead._id
        );

      } else {

        console.log(
          "No qualified lead identified."
        );

      }

    } catch (leadError) {

      console.error(
        "Lead processing failed:",
        leadError.message
      );

    }

  } catch (error) {

    console.error(
      "AI WhatsApp processing error:",
      error
    );

  }
};


// ==========================================
// 4. RECEIVE WHATSAPP WEBHOOK EVENTS
// ==========================================

const receiveWebhook = (req, res) => {

  try {

    const body = req.body;

    if (
      body.object !== "whatsapp_business_account"
    ) {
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


        // Collect incoming messages

        for (const message of messages) {

          const contact = contacts.find(
            item => item.wa_id === message.from
          );

          incomingMessages.push({
            message,
            contact,
            whatsappBusinessAccountId,
            phoneNumberId:
              value.metadata?.phone_number_id
          });

        }


        // Log WhatsApp delivery status updates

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

    console.error(
      "Webhook error:",
      error
    );

    if (!res.headersSent) {
      return res.sendStatus(500);
    }

  }

};


// ==========================================
// 5. EXPORT CONTROLLER FUNCTIONS
// ==========================================

module.exports = {
  verifyWebhook,
  receiveWebhook
};

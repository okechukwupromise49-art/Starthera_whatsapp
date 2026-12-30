
const Conversation = require("../models/Conversation");
const { sendWhatsAppMessage } = require("./whatsapp.service");

const requestHumanHandover = async ({
  businessId,
  conversationId,
  customer,
  reason
}) => {
  // 1. Change the conversation assignment from AI to human
  const conversation = await Conversation.findOneAndUpdate(
    {
      _id: conversationId,
      businessId
    },
    {
      status: "HUMAN_HANDOVER",
      assignedTo: "human"
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!conversation) {
    throw new Error("Conversation not found.");
  }

  // 2. Get the team's WhatsApp number
  const teamNumber = process.env.STARTHERA_TEAM_WHATSAPP_NUMBER;

  let notificationSent = false;

  // 3. Notify the team
  if (teamNumber) {
    const notification = `
STARTHERA HUMAN HANDOVER

A customer needs assistance from a team member.

Customer: ${customer?.name || "Not provided"}
Phone: ${customer?.phone || "Not provided"}

Reason:
${reason || "Customer requires human assistance."}

Please review the conversation and respond to the customer.

Status: Waiting for human response.
    `.trim();

    try {
      await sendWhatsAppMessage(teamNumber, notification);
      notificationSent = true;

      console.log("Human handover notification sent.");

    } catch (error) {
      console.error(
        "Human handover notification failed:",
        error.message
      );
    }
  } else {
    console.warn(
      "STARTHERA_TEAM_WHATSAPP_NUMBER is not configured."
    );
  }

  return {
    conversation,
    notificationSent
  };
};

module.exports = {
  requestHumanHandover
};

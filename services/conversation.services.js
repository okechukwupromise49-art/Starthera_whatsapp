
const Customer = require("../models/Customer");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");

// Find an existing customer or create a new one
const findOrCreateCustomer = async (businessId, customerData) => {
  const { name, phone, email } = customerData;

  let customer = await Customer.findOne({
    businessId,
    phone
  });

  if (!customer) {
    customer = await Customer.create({
      businessId,
      name: name || "",
      phone,
      email: email || ""
    });
  }

  return customer;
};

// Find an active conversation or create a new one
const findOrCreateConversation = async (businessId, customerId, channel = "whatsapp") => {
  let conversation = await Conversation.findOne({
    businessId,
    customerId,
    channel,
    status: {
  $in: ["ACTIVE", "HUMAN_HANDOVER"]
}
  }).sort({ createdAt: -1 });

  if (!conversation) {
    conversation = await Conversation.create({
      businessId,
      customerId,
      channel
    });
  }

  return conversation;
};

// Save a message
const saveMessage = async (businessId, conversationId, sender, content) => {
  const message = await Message.create({
    businessId,
    conversationId,
    sender,
    content
  });

  await Conversation.findOneAndUpdate(
    { _id: conversationId, businessId },
    { lastMessageAt: new Date() }
  );

  return message;
};

// Retrieve conversation history
const getConversationHistory = async (businessId, conversationId, limit = 20) => {
  return await Message.find({
    businessId,
    conversationId
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean()
    .then(messages => messages.reverse());
};

module.exports = {
  findOrCreateCustomer,
  findOrCreateConversation,
  saveMessage,
  getConversationHistory
};


const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true
    },

    channel: {
      type: String,
      enum: ["whatsapp", "web", "instagram"],
      default: "whatsapp"
    },

    status: {
      type: String,
      enum: [
        "ACTIVE",
        "WAITING_FOR_CUSTOMER",
        "FOLLOW_UP_PENDING",
        "RESOLVED",
        "CLOSED",
        "HUMAN_HANDOVER"
      ],
      default: "ACTIVE"
    },

    assignedTo: {
      type: String,
      enum: ["ai", "human"],
      default: "ai"
    },

    lastMessageAt: {
      type: Date,
      default: Date.now
    },

    summary: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

const Conversation = mongoose.model(
  "Conversation",
  conversationSchema
);

module.exports = Conversation;

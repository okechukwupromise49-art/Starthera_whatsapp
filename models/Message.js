
const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },

    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true
    },

    sender: {
      type: String,
      enum: ["customer", "ai", "human"],
      required: true
    },

    content: {
      type: String,
      required: true,
      trim: true
    },

    messageType: {
      type: String,
      enum: ["text", "image", "audio", "video", "document"],
      default: "text"
    },

    externalMessageId: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

messageSchema.index({
  businessId: 1,
  conversationId: 1,
  createdAt: 1
});

const Message = mongoose.model("Message", messageSchema);

module.exports = Message;

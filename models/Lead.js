
const mongoose = require("mongoose");

const leadSchema = new mongoose.Schema(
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

    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true
    },

    service: {
      type: String,
      trim: true,
      default: ""
    },

    projectDescription: {
      type: String,
      trim: true,
      default: ""
    },

    budget: {
      type: String,
      trim: true,
      default: ""
    },

    timeline: {
      type: String,
      trim: true,
      default: ""
    },

    status: {
      type: String,
      enum: [
        "NEW",
        "QUALIFIED",
        "CONTACTED",
        "CONVERTED",
        "LOST"
      ],
      default: "NEW"
    },

    notes: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

const Lead = mongoose.model("Lead", leadSchema);

module.exports = Lead;

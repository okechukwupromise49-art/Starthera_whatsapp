const mongoose = require("mongoose");

const businessSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    whatsappBusinessAccountId: {
      type: String,
      required: true,
      unique: true
    },

    whatsappPhoneNumberId: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

const Business = mongoose.model("Business", businessSchema);

module.exports = Business;
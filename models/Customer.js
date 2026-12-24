
const mongoose = require ("mongoose");

const customerSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },

    name: {
      type: String,
      trim: true,
      default: ""
    },

    phone: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: ""
    },

    preferences: {
      type: [String],
      default: []
    },

    notes: {
      type: String,
      default: ""
    },

    lastInteractionAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// A customer phone number should be unique within each business.
customerSchema.index(
  { businessId: 1, phone: 1 },
  { unique: true }
);

const Customer = mongoose.model("Customer", customerSchema);

module.exports =  Customer;

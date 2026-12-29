
const Lead = require("../models/Lead");

const createOrUpdateLead = async ({
  businessId,
  customerId,
  conversationId,
  service,
  projectDescription,
  budget,
  timeline,
  notes
}) => {
  try {
    const updateData = {};

    // Only update fields that contain information.
    if (service) updateData.service = service;
    if (projectDescription) {
      updateData.projectDescription = projectDescription;
    }
    if (budget) updateData.budget = budget;
    if (timeline) updateData.timeline = timeline;
    if (notes) updateData.notes = notes;

    const lead = await Lead.findOneAndUpdate(
      {
        businessId,
        conversationId
      },
      {
        $set: updateData,

        $setOnInsert: {
          businessId,
          customerId,
          conversationId,
          status: "NEW"
        }
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    return lead;

  } catch (error) {
    console.error("Lead creation/update failed:", error.message);
    throw error;
  }
};

module.exports = {
  createOrUpdateLead
};

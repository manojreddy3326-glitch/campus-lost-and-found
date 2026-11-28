const mongoose = require("mongoose");

/**
 * Claim = one student asking for an item that was reported Found
 * (or offering information about an item reported Lost).
 */
const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Item",
      required: true,
    },
    itemTitle: {
      type: String,
      required: true,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    claimantName: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: [true, "Please describe why this item is yours"],
      trim: true,
      minlength: [10, "Claim message must be at least 10 characters"],
      maxlength: [500, "Claim message cannot exceed 500 characters"],
    },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },
    reviewedBy: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Claim", claimSchema);

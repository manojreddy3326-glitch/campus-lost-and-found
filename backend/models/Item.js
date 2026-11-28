const mongoose = require("mongoose");

/**
 * Item = one lost OR found report.
 * NOTE: there is no "date lost / date found" input in the UI any more.
 * The posting date is stamped by the server (`reportedOn`) so a student
 * cannot back-date or mis-format a report.
 */
const itemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Item name is required"],
      trim: true,
      maxlength: [120, "Item name cannot exceed 120 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      enum: [
        "Electronics",
        "Personal Items",
        "Books & Stationery",
        "ID Cards",
        "Keys",
        "Clothing",
        "Sports",
        "Other",
      ],
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },
    status: {
      type: String,
      enum: ["Lost", "Found"],
      required: [true, "Listing type must be Lost or Found"],
    },
    resolution: {
      type: String,
      enum: ["Open", "Claimed", "Returned"],
      default: "Open",
    },
    // The date the student says the item was lost / found (from the form).
    dateReported: {
      type: Date,
      default: Date.now,
    },
    // Server-side timestamp: when the listing was actually created.
    reportedOn: {
      type: Date,
      default: Date.now,
    },
    contact: {
      type: String,
      default: "Not provided",
    },
    // Optional photo, stored as a compressed data URL (or an https URL).
    image: {
      type: String,
      default: "",
      maxlength: [400000, "Photo is too large"],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    ownerName: {
      type: String,
      default: "Campus user",
    },
  },
  { timestamps: true }
);

// Text index so keyword search can be extended to full-text later.
itemSchema.index({ title: "text", description: "text", location: "text" });

module.exports = mongoose.model("Item", itemSchema);

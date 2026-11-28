const express = require("express");
const mongoose = require("mongoose");
const Claim = require("../models/Claim");
const Item = require("../models/Item");
const { protect } = require("../middleware/auth");

const router = express.Router();

// ---------- GET /api/claims  (my claims, or every claim for an admin) ----------
router.get("/", protect, async (req, res) => {
  try {
    const filter = req.user.role === "admin" ? {} : { claimant: req.user.id };
    const claims = await Claim.find(filter).sort({ createdAt: -1 });

    res.json({ count: claims.length, claims });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch claims" });
  }
});

// ---------- PATCH /api/claims/:id  (approve / reject) ----------
router.patch("/:id", protect, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid claim ID" });
  }

  try {
    const claim = await Claim.findById(req.params.id);

    if (!claim) {
      return res.status(404).json({ message: "Claim not found" });
    }

    const item = await Item.findById(claim.item);
    const isItemOwner = item && String(item.owner) === req.user.id;

    if (!isItemOwner && req.user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "Only the item owner or an admin can review this claim" });
    }

    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const status = typeof body.status === "string" ? body.status : "";
    if (!["Approved", "Rejected"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Status must be either Approved or Rejected" });
    }

    if (claim.status !== "Pending") {
      return res.status(409).json({ message: "This claim has already been reviewed" });
    }
    if (status === "Approved" && (!item || item.resolution !== "Open")) {
      return res.status(409).json({ message: "This item is no longer open for claims" });
    }

    claim.status = status;
    claim.reviewedBy = req.user.name;
    await claim.save();

    // Approving a claim moves the listing to "Claimed".
    if (status === "Approved" && item) {
      item.resolution = "Claimed";
      await item.save();

      const otherPendingClaims = await Claim.find({
        item: claim.item,
        status: "Pending",
        _id: { $ne: claim._id },
      });
      for (const otherClaim of otherPendingClaims) {
        otherClaim.status = "Rejected";
        otherClaim.reviewedBy = req.user.name;
        await otherClaim.save();
      }
    }

    res.json({ message: `Claim ${status.toLowerCase()} successfully!`, claim });
  } catch (error) {
    res.status(500).json({ message: "Unable to update claim", error: error.message });
  }
});

module.exports = router;

const express = require("express");
const Item = require("../models/Item");
const Claim = require("../models/Claim");
const User = require("../models/user");
const { protect, adminOnly } = require("../middleware/auth");

const router = express.Router();

// ---------- GET /api/admin/stats ----------
router.get("/stats", protect, adminOnly, async (req, res) => {
  try {
    const [total, lost, found, returned, pendingClaims, users, items] = await Promise.all([
      Item.countDocuments({}),
      Item.countDocuments({ status: "Lost" }),
      Item.countDocuments({ status: "Found" }),
      Item.countDocuments({ resolution: "Returned" }),
      Claim.countDocuments({ status: "Pending" }),
      User.countDocuments({}),
      Item.find({}).sort({ reportedOn: -1 }).limit(100),
    ]);

    // Category breakdown for the dashboard chart.
    const byCategory = {};
    items.forEach((item) => {
      byCategory[item.category] = (byCategory[item.category] || 0) + 1;
    });

    res.json({
      totalItems: total,
      lostItems: lost,
      foundItems: found,
      returnedItems: returned,
      pendingClaims,
      registeredUsers: users,
      byCategory,
      recentItems: items.slice(0, 5),
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to load statistics" });
  }
});

module.exports = router;

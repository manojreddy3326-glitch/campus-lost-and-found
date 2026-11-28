const express = require("express");
const mongoose = require("mongoose");
const Item = require("../models/Item");
const Claim = require("../models/Claim");
const { protect } = require("../middleware/auth");
const { findPossibleDuplicates } = require("../utils/duplicates");

const router = express.Router();

const CATEGORIES = [
  "Electronics",
  "Personal Items",
  "Books & Stationery",
  "ID Cards",
  "Keys",
  "Clothing",
  "Sports",
  "Other",
];

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const CAMPUS_TIME_ZONE = process.env.CAMPUS_TIME_ZONE || "Asia/Kolkata";

const campusDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAMPUS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

/**
 * Validates the date the student typed (date lost / date found).
 * Returns { value } on success or { error } with a readable message.
 */
const parseReportedDate = (input) => {
  if (input === undefined || input === null || input === "") {
    return { value: new Date() }; // not supplied - use today
  }

  const text = input instanceof Date ? input.toISOString().slice(0, 10) : String(input).trim();
  const match = /^(\d{4}-\d{2}-\d{2})(?:T.*)?$/.exec(text);
  if (!match) {
    return { error: "Please choose a valid date" };
  }

  const dateText = match[1];
  const parsed = new Date(`${dateText}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateText) {
    return { error: "Please choose a valid date" };
  }

  if (dateText > campusDate()) {
    return { error: "The date cannot be in the future" };
  }

  return { value: parsed };
};

/** Accepts a data URL of an image or a plain HTTPS URL, capped in size. */
const parseImage = (input) => {
  if (!input) return { value: "" };

  const image = String(input);

  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(image) && !/^https:\/\//i.test(image)) {
    return { error: "The photo must be a PNG, JPG or WebP image" };
  }

  if (image.length > 400000) {
    return { error: "The photo is too large - please choose a smaller image" };
  }

  return { value: image };
};

/** Builds a Mongo filter from the query string (search + filters + sorting). */
const buildFilter = (query) => {
  const filter = {};

  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [
      { title: rx },
      { description: rx },
      { location: rx },
      { category: rx },
    ];
  }

  if (query.category && query.category !== "All") filter.category = query.category;
  if (query.location) filter.location = new RegExp(escapeRegex(query.location), "i");
  if (query.type && ["Lost", "Found"].includes(query.type)) filter.status = query.type;
  if (query.resolution) filter.resolution = query.resolution;

  return filter;
};

// ---------- GET /api/items  (search, filters, sorting, paging) ----------
router.get("/", async (req, res) => {
  try {
    for (const key of ["search", "category", "location", "type", "resolution", "sort"]) {
      if (req.query[key] !== undefined && typeof req.query[key] !== "string") {
        return res.status(400).json({ message: `Invalid ${key} filter` });
      }
    }
    if (req.query.search && req.query.search.length > 100) {
      return res.status(400).json({ message: "Search text cannot exceed 100 characters" });
    }
    if (req.query.location && req.query.location.length > 120) {
      return res.status(400).json({ message: "Location filter cannot exceed 120 characters" });
    }
    if (req.query.category && req.query.category !== "All" && !CATEGORIES.includes(req.query.category)) {
      return res.status(400).json({ message: "Please choose a valid category" });
    }
    if (req.query.type && !["Lost", "Found"].includes(req.query.type)) {
      return res.status(400).json({ message: "Type must be Lost or Found" });
    }
    if (req.query.resolution && !["Open", "Claimed", "Returned"].includes(req.query.resolution)) {
      return res.status(400).json({ message: "Invalid resolution filter" });
    }
    if (req.query.sort && !["newest", "oldest"].includes(req.query.sort)) {
      return res.status(400).json({ message: "Sort must be newest or oldest" });
    }

    const filter = buildFilter(req.query);
    const sort = req.query.sort === "oldest" ? { reportedOn: 1 } : { reportedOn: -1 };
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const requestedPage = Number.parseInt(req.query.page, 10);
    const limit = Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 100)
      : 50;
    const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

    const [items, total] = await Promise.all([
      Item.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit),
      Item.countDocuments(filter),
    ]);

    res.status(200).json({ count: items.length, total, page, items });
  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch items",
      error: error.message,
    });
  }
});

// ---------- GET /api/items/mine  (dashboard) ----------
router.get("/mine", protect, async (req, res) => {
  try {
    const items = await Item.find({ owner: req.user.id }).sort({ reportedOn: -1 });
    const claims = await Claim.find({ claimant: req.user.id }).sort({ createdAt: -1 });

    res.status(200).json({ count: items.length, items, claims });
  } catch (error) {
    res.status(500).json({ message: "Unable to load your dashboard" });
  }
});

// ---------- GET /api/items/meta/categories ----------
router.get("/meta/categories", (req, res) => {
  res.json({ categories: CATEGORIES });
});

// ---------- GET /api/items/:id ----------
router.get("/:id", async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid item ID" });
  }

  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    res.json(item);
  } catch (error) {
    res.status(400).json({ message: "Invalid item ID" });
  }
});

// ---------- POST /api/items  (protected) ----------
router.post("/", protect, async (req, res) => {
  try {
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const {
      name,
      title,
      description,
      category,
      location,
      type,
      status,
      contact,
      image,
      date,
      dateReported,
    } = body;

    const rawTitle = title ?? name;
    const itemTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
    const rawStatus = String(status || type || "").toLowerCase();
    const itemStatus = rawStatus === "lost" ? "Lost" : rawStatus === "found" ? "Found" : "";

    const errors = [];
    if (!itemTitle) errors.push("Item name is required");
    if (itemTitle.length > 120) errors.push("Item name cannot exceed 120 characters");
    if (typeof description !== "string" || description.trim().length < 10)
      errors.push("Description must be at least 10 characters");
    else if (description.trim().length > 1000)
      errors.push("Description cannot exceed 1000 characters");
    if (!category || !CATEGORIES.includes(category)) errors.push("Please choose a valid category");
    if (typeof location !== "string" || !location.trim()) errors.push("Location is required");
    else if (location.trim().length > 120) errors.push("Location cannot exceed 120 characters");
    if (!itemStatus) errors.push("Listing type must be Lost or Found");
    if (contact !== undefined && (typeof contact !== "string" || contact.length > 200)) {
      errors.push("Contact details cannot exceed 200 characters");
    }

    const parsedDate = parseReportedDate(date ?? dateReported);
    if (parsedDate.error) errors.push(parsedDate.error);

    const parsedImage = parseImage(image);
    if (parsedImage.error) errors.push(parsedImage.error);

    if (errors.length) {
      return res.status(400).json({
        message: errors[0],
        errors,
      });
    }

    // Custom feature: warn about similar reports before creating a duplicate.
    const possibleDuplicates = await findPossibleDuplicates(Item, {
      title: itemTitle,
      category,
      status: itemStatus,
    });

    // dateReported comes from the form; reportedOn is stamped by the server.
    const savedItem = await Item.create({
      title: itemTitle,
      description: String(description).trim(),
      category,
      location: location.trim(),
      status: itemStatus,
      dateReported: parsedDate.value,
      reportedOn: new Date(),
      contact: typeof contact === "string" && contact.trim() ? contact.trim() : "Not provided",
      image: parsedImage.value,
      owner: req.user.id,
      ownerName: req.user.name,
    });

    res.status(201).json({
      message: "Item posted successfully!",
      possibleDuplicates,
      item: savedItem,
    });
  } catch (error) {
    console.error("POST ITEM ERROR:", error.message);
    res.status(500).json({ message: "Failed to post item", error: error.message });
  }
});

// ---------- PUT /api/items/:id  (owner or admin) ----------
router.put("/:id", protect, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid item ID" });
  }

  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    const isOwner = String(item.owner) === req.user.id;
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ message: "You can only edit your own listings" });
    }

    // Whitelist: owner and reportedOn can never be changed from the client.
    const allowed = [
      "title",
      "description",
      "category",
      "location",
      "resolution",
      "contact",
      "image",
      "dateReported",
    ];
    const updates = {};
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    allowed.forEach((key) => {
      if (body[key] !== undefined) updates[key] = body[key];
    });

    if (updates.resolution !== undefined && req.user.role !== "admin") {
      return res.status(403).json({ message: "Only an admin can change item resolution" });
    }
    if (updates.title !== undefined) {
      if (typeof updates.title !== "string" || !updates.title.trim() || updates.title.trim().length > 120) {
        return res.status(400).json({ message: "Item name must be between 1 and 120 characters" });
      }
      updates.title = updates.title.trim();
    }
    if (updates.description !== undefined) {
      if (typeof updates.description !== "string" || updates.description.trim().length < 10 || updates.description.trim().length > 1000) {
        return res.status(400).json({ message: "Description must be between 10 and 1000 characters" });
      }
      updates.description = updates.description.trim();
    }
    if (updates.location !== undefined) {
      if (typeof updates.location !== "string" || !updates.location.trim() || updates.location.trim().length > 120) {
        return res.status(400).json({ message: "Location must be between 1 and 120 characters" });
      }
      updates.location = updates.location.trim();
    }
    if (updates.contact !== undefined && (typeof updates.contact !== "string" || updates.contact.length > 200)) {
      return res.status(400).json({ message: "Contact details cannot exceed 200 characters" });
    }

    if (updates.category && !CATEGORIES.includes(updates.category)) {
      return res.status(400).json({ message: "Please choose a valid category" });
    }
    if (updates.resolution && !["Open", "Claimed", "Returned"].includes(updates.resolution)) {
      return res.status(400).json({ message: "Resolution must be Open, Claimed or Returned" });
    }

    if (updates.dateReported !== undefined) {
      const parsedDate = parseReportedDate(updates.dateReported);
      if (parsedDate.error) {
        return res.status(400).json({ message: parsedDate.error });
      }
      updates.dateReported = parsedDate.value;
    }

    if (updates.image !== undefined) {
      const parsedImage = parseImage(updates.image);
      if (parsedImage.error) {
        return res.status(400).json({ message: parsedImage.error });
      }
      updates.image = parsedImage.value;
    }

    const updatedItem = await Item.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({ message: "Item updated successfully!", item: updatedItem });
  } catch (error) {
    res.status(400).json({ message: "Unable to update item", error: error.message });
  }
});

// ---------- DELETE /api/items/:id  (owner or admin) ----------
router.delete("/:id", protect, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid item ID" });
  }

  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    const isOwner = String(item.owner) === req.user.id;
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ message: "You can only delete your own listings" });
    }

    await Item.findByIdAndDelete(req.params.id);
    await Claim.deleteMany({ item: req.params.id });

    res.json({ message: "Item deleted successfully!" });
  } catch (error) {
    res.status(400).json({ message: "Invalid item ID" });
  }
});

// ---------- POST /api/items/:id/claims  (submit a claim) ----------
router.post("/:id/claims", protect, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid item ID" });
  }

  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    if (String(item.owner) === req.user.id) {
      return res.status(400).json({ message: "You cannot claim your own listing" });
    }

    if (item.resolution !== "Open") {
      return res.status(409).json({ message: "This item is no longer open for claims" });
    }

    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (message.length < 10 || message.length > 500) {
      return res
        .status(400)
        .json({ message: "Claim details must be between 10 and 500 characters" });
    }

    const existingClaim = await Claim.findOne({ item: item._id, claimant: req.user.id, status: "Pending" });
    if (existingClaim) {
      return res.status(409).json({ message: "You already have a pending claim for this item" });
    }

    const claim = await Claim.create({
      item: req.params.id,
      itemTitle: item.title,
      claimant: req.user.id,
      claimantName: req.user.name,
      message,
    });

    res.status(201).json({ message: "Claim submitted successfully!", claim });
  } catch (error) {
    res.status(500).json({ message: "Failed to submit claim", error: error.message });
  }
});

module.exports = router;

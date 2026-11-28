/**
 * Additive demo-data seeder. It never clears or overwrites existing records.
 * Run only after setting SEED_DEMO_DATA=true; production also requires
 * ALLOW_PRODUCTION_SEED=true. Optional admin bootstrap uses private env vars.
 */
const dotenv = require("dotenv");
dotenv.config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const User = require("./models/user");
const Item = require("./models/Item");

const DEMO_ITEMS = [
  ["Black laptop charger", "Electronics", "Found", "Central Library", "65W USB-C charger found beside the reading area."],
  ["Blue student card holder", "ID Cards", "Lost", "Main Canteen", "Blue card holder with a plain navy lanyard."],
  ["Steel water bottle", "Personal Items", "Lost", "Sports Complex", "One litre steel bottle with a small dent near the cap."],
  ["Scientific calculator", "Electronics", "Found", "Block B Room 204", "Scientific calculator left on a classroom desk."],
  ["Brass room key", "Keys", "Lost", "Hostel Block 3", "Single brass key attached to a green tag."],
  ["Data structures textbook", "Books & Stationery", "Found", "Central Library", "Hardcover data structures textbook left on a study table."],
  ["Wireless earbuds case", "Electronics", "Lost", "North Gate Shuttle Stop", "White earbuds in a small black charging case."],
  ["Navy hoodie", "Clothing", "Found", "University Auditorium", "Navy medium-size hoodie left after an event."],
  ["Badminton racket", "Sports", "Lost", "Indoor Court", "Racket with a blue overgrip left near the court."],
  ["Black frame spectacles", "Personal Items", "Found", "Physics Laboratory", "Rectangular black-frame spectacles in a grey case."],
  ["USB flash drive", "Electronics", "Lost", "Computer Lab 3", "Small USB flash drive with a blue cap."],
  ["Chemistry record book", "Books & Stationery", "Found", "Block C Corridor", "Spiral chemistry record book left near the corridor benches."],
];

const ensureBootstrapAdmin = async () => {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email && !password) return false;
  if (!email || !password || password.length < 16) {
    throw new Error("Set both bootstrap admin values; the password must be at least 16 characters");
  }

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== "admin") {
      throw new Error("The configured bootstrap account exists but is not an admin; no changes were made");
    }
    return false;
  }

  await User.create({
    name: process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Campus Administrator",
    email,
    password: await bcrypt.hash(password, 12),
    role: "admin",
  });
  return true;
};

const run = async () => {
  if (process.env.SEED_DEMO_DATA !== "true") {
    throw new Error("Refusing to seed: set SEED_DEMO_DATA=true to confirm the additive sample-data operation");
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PRODUCTION_SEED !== "true") {
    throw new Error("Production seeding also requires ALLOW_PRODUCTION_SEED=true");
  }

  await connectDB();
  try {
    const adminCreated = await ensureBootstrapAdmin();
    let itemsCreated = 0;

    for (let index = 0; index < DEMO_ITEMS.length; index += 1) {
      const [title, category, status, location, description] = DEMO_ITEMS[index];
      const existing = await Item.findOne({ title, category, status, location });
      if (existing) continue;

      await Item.create({
        title,
        category,
        status,
        location,
        description,
        dateReported: new Date(Date.now() - index * 60 * 60 * 1000),
        reportedOn: new Date(Date.now() - index * 60 * 60 * 1000),
        contact: "Not provided",
        owner: null,
        ownerName: "Campus community",
        image: "",
      });
      itemsCreated += 1;
    }

    console.log(`Added ${itemsCreated} sample item(s). Existing data was preserved.`);
    console.log(`Bootstrap administrator ${adminCreated ? "created" : "not changed"}.`);
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  run().catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { DEMO_ITEMS, run };

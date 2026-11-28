/**
 * Loopback-only API test server. It loads the production Express app and routes
 * with in-memory model substitutes, so Newman never touches local MongoDB.
 * Set TEST_STUDENT_PASSWORD and TEST_ADMIN_PASSWORD in the launching shell.
 */
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");

process.env.NODE_ENV = "test";
process.env.PORT = process.env.TEST_PORT || "5055";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");

if (!process.env.TEST_STUDENT_PASSWORD || !process.env.TEST_ADMIN_PASSWORD) {
  throw new Error("Set temporary TEST_STUDENT_PASSWORD and TEST_ADMIN_PASSWORD values before starting the test server");
}

const { MemoryModel } = require("./memory-db");
const itemModel = new MemoryModel("Item");
const userModel = new MemoryModel("User", { role: "student" });
const claimModel = new MemoryModel("Claim", { status: "Pending", reviewedBy: "" });

const modelsDir = path.resolve(__dirname, "..", "models");
const replaceModel = (filename, model) => {
  const resolved = path.join(modelsDir, filename);
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports: model,
    children: [],
    paths: [],
  };
};

replaceModel("Item.js", itemModel);
replaceModel("user.js", userModel);
replaceModel("Claim.js", claimModel);

const app = require("../server");

const SAMPLE_ITEMS = [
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

const seedTestData = async () => {
  const admin = await userModel.create({
    name: "Sample Administrator",
    email: process.env.TEST_ADMIN_EMAIL || "admin@example.invalid",
    password: await bcrypt.hash(process.env.TEST_ADMIN_PASSWORD, 10),
    role: "admin",
  });
  const student = await userModel.create({
    name: "Sample Student A",
    email: process.env.TEST_STUDENT_EMAIL || "student-a@example.invalid",
    password: await bcrypt.hash(process.env.TEST_STUDENT_PASSWORD, 10),
    role: "student",
  });
  const anotherStudent = await userModel.create({
    name: "Sample Student B",
    email: "student-b@example.invalid",
    password: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10),
    role: "student",
  });

  for (let index = 0; index < SAMPLE_ITEMS.length; index += 1) {
    const [title, category, status, location, description] = SAMPLE_ITEMS[index];
    const owner = index % 2 === 0 ? anotherStudent : student;
    await itemModel.create({
      title,
      category,
      status,
      location,
      description,
      reportedOn: new Date(Date.now() - (SAMPLE_ITEMS.length - index) * 60 * 60 * 1000),
      dateReported: new Date(Date.now() - (SAMPLE_ITEMS.length - index) * 60 * 60 * 1000),
      contact: "Not provided",
      owner: String(owner._id),
      ownerName: owner.name,
      resolution: "Open",
      image: "",
    });
  }

  return { admin, student, anotherStudent };
};

if (require.main === module) {
  seedTestData()
    .then(() => {
      app.listen(Number(process.env.PORT), "127.0.0.1", () => {
        console.log(`Isolated API test server listening on http://127.0.0.1:${process.env.PORT}`);
      });
    })
    .catch((error) => {
      console.error("Test server setup failed:", error.message);
      process.exitCode = 1;
    });
}

module.exports = { app, seedTestData };

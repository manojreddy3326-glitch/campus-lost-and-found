/**
 * Backs up the local project database to LOCALAPPDATA, then copies its three
 * collections to Atlas without dropping or replacing any destination records.
 * The Atlas URI is supplied through ATLAS_URI at runtime and is never logged.
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const dotenv = require("dotenv");
dotenv.config();

const { MongoClient } = require("mongodb");
const { EJSON } = require("bson");

const COLLECTIONS = ["users", "items", "claims"];
const localUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/campus_lost_found";
const atlasUri = process.env.ATLAS_URI;

const sameDocument = (left, right) =>
  EJSON.stringify(left, { relaxed: false }) === EJSON.stringify(right, { relaxed: false });

const readCollections = async (database) => {
  const result = {};
  for (const name of COLLECTIONS) {
    result[name] = await database.collection(name).find({}).toArray();
  }
  return result;
};

const migrate = async () => {
  if (!atlasUri || !atlasUri.startsWith("mongodb")) {
    throw new Error("ATLAS_URI must be set in the launching process");
  }
  if (!process.env.LOCALAPPDATA) {
    throw new Error("LOCALAPPDATA is unavailable; no backup was written");
  }

  const sourceClient = new MongoClient(localUri, { serverSelectionTimeoutMS: 10000 });
  let atlasClient;
  try {
    await sourceClient.connect();
    const sourceDatabase = sourceClient.db("campus_lost_found");
    const snapshot = await readCollections(sourceDatabase);
    const sourceCounts = Object.fromEntries(
      Object.entries(snapshot).map(([name, records]) => [name, records.length])
    );

    const backupDirectory = path.join(
      process.env.LOCALAPPDATA,
      "Campus-Lost-and-Found",
      "backups"
    );
    fs.mkdirSync(backupDirectory, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupPath = path.join(backupDirectory, `campus_lost_found-${timestamp}.ejson.gz`);
    const backup = EJSON.stringify(
      { database: "campus_lost_found", createdAt: new Date(), collections: snapshot },
      { relaxed: false }
    );
    fs.writeFileSync(backupPath, zlib.gzipSync(Buffer.from(backup, "utf8")), { flag: "wx" });

    atlasClient = new MongoClient(atlasUri, { serverSelectionTimeoutMS: 15000 });
    await atlasClient.connect();
    const atlasDatabaseName = new URL(atlasUri).pathname.replace(/^\//, "") || "campus_lost_found";
    const atlasDatabase = atlasClient.db(decodeURIComponent(atlasDatabaseName));

    for (const name of COLLECTIONS) {
      const collection = atlasDatabase.collection(name);
      const existing = await collection.find({}).toArray();
      const existingById = new Map(existing.map((record) => [String(record._id), record]));
      const missing = [];

      for (const sourceRecord of snapshot[name]) {
        const existingRecord = existingById.get(String(sourceRecord._id));
        if (existingRecord && !sameDocument(sourceRecord, existingRecord)) {
          throw new Error(`Atlas ${name} contains a conflicting _id; no record was overwritten`);
        }
        if (!existingRecord) missing.push(sourceRecord);
      }

      if (missing.length) await collection.insertMany(missing, { ordered: true });
    }

    const verified = await readCollections(atlasDatabase);
    for (const name of COLLECTIONS) {
      const verifiedById = new Map(verified[name].map((record) => [String(record._id), record]));
      for (const sourceRecord of snapshot[name]) {
        const restored = verifiedById.get(String(sourceRecord._id));
        if (!restored || !sameDocument(sourceRecord, restored)) {
          throw new Error(`Atlas verification failed for a ${name} record`);
        }
      }
    }

    console.log("Atlas migration verified. Source database was read only.");
    console.log(`Private backup: ${backupPath}`);
    console.log(`Source records copied/verified: ${JSON.stringify(sourceCounts)}`);
  } finally {
    await Promise.allSettled([
      sourceClient.close(),
      atlasClient ? atlasClient.close() : Promise.resolve(),
    ]);
  }
};

migrate().catch((error) => {
  console.error("Atlas migration failed:", error.message);
  process.exitCode = 1;
});

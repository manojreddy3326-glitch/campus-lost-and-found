const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (process.env.NODE_ENV === "production" && !uri) {
    throw new Error("MONGO_URI must be configured in production");
  }

  const connectionString = uri || "mongodb://127.0.0.1:27017/campus_lost_found";

  try {
    await mongoose.connect(connectionString, { serverSelectionTimeoutMS: 10000 });
    console.log("MongoDB connection established");
    return mongoose.connection;
  } catch (error) {
    throw new Error(`MongoDB connection failed: ${error.message}`);
  }
};

module.exports = connectDB;

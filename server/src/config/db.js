const mongoose = require("mongoose");

const connectDb = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is missing in environment variables");
  }

  await mongoose.connect(mongoUri, {
    autoIndex: false,
  });

  console.log("MongoDB connected");
};

module.exports = { connectDb };

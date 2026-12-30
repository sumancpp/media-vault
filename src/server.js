
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const PORT = process.env.PORT || 5000;

if (!process.env.MONGO_URI) {
  throw new Error("MONGO_URI is not configured. Add it to your .env file.");
}

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not configured. Add it to your .env file.");
}

try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");

  const { default: app } = await import("./app.js");
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
} catch (error) {
  console.error("Server startup failed:", error);
  process.exitCode = 1;
}

import express from "express";
import authRoutes from "./routes/auth.routes.js";
import fileRoutes from "./routes/file.routes.js";

const app = express();

app.use(express.json());

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    data: { status: "ok", message: "Media Vault API is running" },
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/files", fileRoutes);

export default app;
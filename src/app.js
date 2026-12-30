import express from "express";

const app = express();

app.use(express.json());

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    data: { status: "ok", message: "Media Vault API is running" },
  });
});

export default app;
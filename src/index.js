import express from "express";
import mediaRoutes from "./routes/media.route.js";
import cors from "cors";
import userRoutes from "./routes/user.routes.js";
import { config as configDotenv } from "dotenv";
configDotenv();

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Root route
app.get("/", (req, res) => {
  return res.send("Welcome to ImageKFormat");
});

// Warm-up endpoint for the frontend. Render sleeps free instances after a
// period of inactivity; this responds as soon as the process is awake.
app.get("/api/health", (req, res) => {
  res.set("Cache-Control", "no-store");
  return res.json({
    success: true,
    status: "ok",
    service: "image-k-format-backend",
    uptime: Math.round(process.uptime()),
  });
});

app.use("/api/users", userRoutes);
app.use("/api/media", mediaRoutes);

// Multer errors otherwise fall through to Express' HTML error page, which is
// harder for the upload UI to explain than a small JSON response.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err?.code === "LIMIT_FILE_SIZE") {
    return res
      .status(413)
      .json({ success: false, error: "Image is larger than 10 MB." });
  }

  console.error(err);
  return res
    .status(500)
    .json({ success: false, error: "Unexpected server error." });
});

app.listen(PORT, () =>
  console.log(`🚀 Server is running at http://localhost:${PORT}`)
);

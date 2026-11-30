import multer from "multer";
import fs from "node:fs";
import path from "node:path";

// Store files temporarily in /uploads. Create the folder first because git
// does not keep empty directories and a fresh deploy may not have it.
const uploadDir = path.join(process.cwd(), "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

export const upload = multer({
  storage,
  limits: {
    // Keep in sync with the 10 MB limit shown in the studio UI.
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

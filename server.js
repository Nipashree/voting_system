const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use("/storage", express.static(path.join(__dirname, "../storage")));

// PostgreSQL connection
const pool = new Pool({
  user: "nipas",
  host: "localhost",
  database: "vote",
  password: "",      // leave empty if none
  port: 5432,
});

// Test DB connection
pool.query("SELECT NOW()", (err, res) => {
  if (err) console.error("❌ DB connection failed:", err);
  else console.log("✅ PostgreSQL connected:", res.rows[0]);
});

// Multer storage (photo upload)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, "../storage");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + file.originalname;
    cb(null, unique);
  }
});

const upload = multer({ storage });

// API: Register voter
app.post("/api/register-voter", upload.single("photo"), async (req, res) => {
  try {
    const { name, aadhaar, dob } = req.body;
    const photoPath = req.file ? `/storage/${req.file.filename}` : null;

    if (!name || !aadhaar || !dob || !photoPath) {
      return res.status(400).json({ error: "All fields required" });
    }

    const exists = await pool.query(
      "SELECT id FROM voters WHERE aadhaar = $1",
      [aadhaar]
    );

    if (exists.rows.length > 0) {
      return res.status(409).json({ error: "Aadhaar already registered" });
    }

    const result = await pool.query(
      `INSERT INTO voters (name, aadhaar, dob, photo_path)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, aadhaar, dob, photoPath]
    );

    res.json({ success: true, voter: result.rows[0] });

  } catch (err) {
    console.error("REGISTER ERROR:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Backend running at http://localhost:${PORT}`);
});

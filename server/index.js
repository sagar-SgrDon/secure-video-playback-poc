const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = 3000;
const SECRET_KEY = "SUPER_SECRET_KEY_DO_NOT_SHARE"; // In real app, use ENV variable

// Enable CORS for frontend
app.use(cors());
app.use(express.json()); // Enable JSON body parsing

// Middleware to manually read raw body for DRM proxy (Legacy Widevine Support)
app.use((req, res, next) => {
  if (req.method === "POST" && req.path === "/drm/license") {
    let data = [];
    req.on("data", (chunk) => data.push(chunk));
    req.on("end", () => {
      if (data.length > 0) {
        req.body = Buffer.concat(data);
      }
      next();
    });
  } else {
    next();
  }
});

const CONTENT_DIR = path.join(__dirname, "../content");

// ----------------------------------------------------
// 1. Auth Endpoint: Generate Short-Lived Token
// ----------------------------------------------------
app.post("/auth/token", (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: "userId required" });

  // Token valid for 10 minutes only
  const token = jwt.sign({ userId, access: "premium" }, SECRET_KEY, {
    expiresIn: "10m",
  });

  res.json({ token });
});

// ----------------------------------------------------
// 2. Security Middleware: Validate Token
// ----------------------------------------------------
const verifyToken = (req, res, next) => {
  // Allow initial master playlist without token?
  // Ideally, even manifest should be protected.
  // We look for token in Query Param OR Header.

  let token = req.query.token || req.headers.authorization;

  if (token && token.startsWith("Bearer ")) {
    token = token.slice(7, token.length);
  }

  if (!token) {
    console.log(`[Blocked] No token for ${req.path}`);
    return res.status(403).send("Forbidden: No token provided");
  }

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.user = decoded;
    next();
  } catch (err) {
    console.log(`[Blocked] Invalid token for ${req.path}: ${err.message}`);
    return res.status(403).send("Forbidden: Invalid or expired token");
  }
};

// ----------------------------------------------------
// 3. Serve Protected Content (AES-128 HLS)
// ----------------------------------------------------
// Protect everything under /content/aes/
// Player must send token via Auth header or query param.

app.use(
  "/content/aes",
  verifyToken,
  express.static(path.join(CONTENT_DIR, "aes"))
);

// Serve legacy open content (Widevine demo) normally
app.use("/content", express.static(CONTENT_DIR));

// ----------------------------------------------------
// Legacy: Widevine License Proxy
// ----------------------------------------------------
app.post("/drm/license", async (req, res) => {
  try {
    // ... (Existing Proxy Logic if needed) ...
    // Reduced for brevity in this view, assuming widevine handled separately.
    // But keeping simple response for now to focus on AES
    res.status(501).send("Widevine Proxy not active in AES mode");
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get("/", (req, res) => {
  res.send("Secure Video Server Running. \nUse /auth/token to get access.");
});

app.listen(PORT, () => {
  console.log(`Secure Server running at http://localhost:${PORT}`);
  console.log(`Protected content at /content/aes/`);
});

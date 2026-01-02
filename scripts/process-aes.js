/**
 * AES-128 HLS Encryption Script
 *
 * - Generates a random 16-byte key and IV
 * - Creates a key info file for FFmpeg
 * - Transcodes input.mp4 to HLS with AES-128 encryption
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const tools = require("./env");

// Paths
const CONTENT_DIR = path.join(__dirname, "../content/aes");
const INPUT_FILE = path.join(__dirname, "../content/input.mp4");
const OUTPUT_PLAYLIST = path.join(CONTENT_DIR, "playlist.m3u8");
const KEY_FILE_Path = path.join(CONTENT_DIR, "enc.key");
const KEY_INFO_FILE = path.join(CONTENT_DIR, "enc.keyinfo");

// Public URL for the key (The player will request this)
// We will route this through our secure backend
const KEY_URI = "http://localhost:3000/content/aes/enc.key";

// Resolve FFmpeg
const ffmpegCmd = tools.ffmpeg ? `"${tools.ffmpeg}"` : "ffmpeg";

if (!tools.isConfigured) {
  console.warn("NOTICE: Local tools not fully configured. Using system PATH.");
}

// Ensure output directory exists
if (fs.existsSync(CONTENT_DIR)) {
  fs.rmSync(CONTENT_DIR, { recursive: true, force: true });
}
fs.mkdirSync(CONTENT_DIR, { recursive: true });

// Check input
if (!fs.existsSync(INPUT_FILE)) {
  console.error("Input file not found at:", INPUT_FILE);
  console.log(
    "Please run 'node scripts/process.js' first to generate input.mp4"
  );
  process.exit(1);
}

// ----------------------------------------------------
// STEP 1: Generate Encryption Key & IV
// ----------------------------------------------------
console.log("Generating AES-128 key...");

const key = crypto.randomBytes(16); // 128-bit key
const iv = crypto.randomBytes(16).toString("hex");

// Write the key to a binary file
fs.writeFileSync(KEY_FILE_Path, key);

// Create Key Info file for FFmpeg
// Format: <URI>\n<Path to key file>\n<IV (optional)>
const keyInfoContent = `${KEY_URI}\n${KEY_FILE_Path}\n${iv}`;
fs.writeFileSync(KEY_INFO_FILE, keyInfoContent);

console.log(`Key saved to: ${KEY_FILE_Path}`);
console.log(`Key Info saved to: ${KEY_INFO_FILE}`);

// ----------------------------------------------------
// STEP 2: Transcode & Encrypt with FFmpeg
// ----------------------------------------------------
console.log("Starting FFmpeg HLS encryption...");

const command =
  `${ffmpegCmd} -y -i "${INPUT_FILE}" ` +
  `-c:v libx264 -preset fast -b:v 1500k -g 60 ` +
  `-c:a aac -b:a 128k ` +
  `-hls_time 4 ` +
  `-hls_list_size 0 ` +
  `-hls_key_info_file "${KEY_INFO_FILE}" ` +
  `-hls_playlist_type vod ` +
  `-hls_segment_filename "${path.join(CONTENT_DIR, "segment_%03d.ts")}" ` +
  `"${OUTPUT_PLAYLIST}"`;

console.log(`Running: ${command}`);

try {
  execSync(command, { stdio: "inherit" });
  console.log("\n✅ AES-128 HLS Packaging Complete!");
  console.log(`▶ Playlist: ${OUTPUT_PLAYLIST}`);

  // Cleanup sensitive key info file (FFmpeg doesn't need it anymore, but we keep the key)
  fs.unlinkSync(KEY_INFO_FILE);
  console.log("🧹 Cleaned up temporary key info file.");
} catch (err) {
  console.error("❌ FFmpeg failed:", err.message);
  process.exit(1);
}

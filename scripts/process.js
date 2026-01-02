/**
 * DRM Video Packaging Script (Widevine PoC)
 *
 * - Generates a dummy MP4 if not present
 * - Encrypts video using Shaka Packager (offline fixed-key encryption)
 * - Produces Widevine-compatible HLS (.m3u8 + .m4s)
 * - DOES NOT contact license server during packaging
 *
 * License server is used ONLY at playback time.
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const tools = require("./env");

// Paths
const CONTENT_DIR = path.join(__dirname, "../content");
const INPUT_FILE = path.join(CONTENT_DIR, "input.mp4");
const OUTPUT_MANIFEST = path.join(CONTENT_DIR, "encrypted.m3u8");

// Widevine TEST keys (PoC only — DO NOT use in production)
// Widevine TEST keys (Standard Shaka/Widevine Test Vectors)
const KEY_ID = "f3c5e0361e6654b28f8049c778b23946";
const KEY = "a4631a153a443df9eed0593043db7519";

// Resolve tool commands
const ffmpegCmd = tools.ffmpeg ? `"${tools.ffmpeg}"` : "ffmpeg";
const packagerCmd = tools.packager ? `"${tools.packager}"` : "packager";

if (!tools.isConfigured) {
  console.warn(
    "NOTICE: Local tools not fully configured. Falling back to system PATH."
  );
} else {
  console.log("Using local tools:");
  console.log(`FFmpeg: ${tools.ffmpeg}`);
  console.log(`Packager: ${tools.packager}`);
}

// Ensure content directory exists
if (!fs.existsSync(CONTENT_DIR)) {
  fs.mkdirSync(CONTENT_DIR, { recursive: true });
}

// ----------------------------------------------------
// STEP 1: Generate dummy video if missing
// ----------------------------------------------------
if (!fs.existsSync(INPUT_FILE)) {
  console.log("Input video not found. Generating dummy video...");
  try {
    // Generates video (testsrc) AND audio (sine wave 1kHz)
    execSync(
      `${ffmpegCmd} -f lavfi -i testsrc=duration=60:size=1280x720:rate=30 ` +
        `-f lavfi -i "sine=frequency=1000:duration=60" ` +
        `-c:v libx264 -pix_fmt yuv420p -c:a aac -b:a 128k "${INPUT_FILE}"`,
      { stdio: "inherit" }
    );
  } catch (err) {
    console.error("Failed to generate input video.");
    process.exit(1);
  }
}

// ----------------------------------------------------
// STEP 2: Clean old encrypted files
// ----------------------------------------------------
console.log("Cleaning previous encrypted output...");
fs.readdirSync(CONTENT_DIR).forEach((file) => {
  if (file !== "input.mp4") {
    fs.unlinkSync(path.join(CONTENT_DIR, file));
  }
});

// ----------------------------------------------------
// STEP 3: Encrypt using Shaka Packager (OFFLINE)
// ----------------------------------------------------
console.log("Encrypting video (Widevine PoC, fixed-key, offline)...");

try {
  const command =
    `${packagerCmd} ` +
    `in="${INPUT_FILE}",stream=video,init_segment="${path.join(
      CONTENT_DIR,
      "init_video.mp4"
    )}",output="${path.join(
      CONTENT_DIR,
      "video_segment_$Number$.m4s"
    )}",playlist_name="${path.join(CONTENT_DIR, "video.m3u8")}" ` +
    `in="${INPUT_FILE}",stream=audio,init_segment="${path.join(
      CONTENT_DIR,
      "init_audio.mp4"
    )}",output="${path.join(
      CONTENT_DIR,
      "audio_segment_$Number$.m4s"
    )}",playlist_name="${path.join(CONTENT_DIR, "audio.m3u8")}" ` +
    `--enable_fixed_key_encryption ` +
    `--keys label=:key_id=${KEY_ID}:key=${KEY} ` +
    `--protection_systems Widevine ` +
    `--protection_scheme cenc ` +
    `--segment_duration 2 ` +
    `--clear_lead 0 ` +
    `--hls_master_playlist_output "${OUTPUT_MANIFEST}"`;

  console.log("Running command:\n", command);
  execSync(command, { stdio: "inherit" });

  console.log("\n✅ Encryption complete!");
  console.log(`📄 Manifest: ${OUTPUT_MANIFEST}`);
} catch (err) {
  console.error("\n❌ Encryption failed.");
  process.exit(1);
}

# Secure Video Playback PoC

A Proof of Concept (PoC) demonstrating a secure, self-hosted video streaming architecture. This project implements **AES-128 Encryption**, **JWT-based Token Authentication**, and **Dynamic Client-Side Watermarking** to protect video content from unauthorized access and screen recording.

---

## 🚀 Key Features (The "Why")

This PoC showcases how to build a "Netflix-like" secure player where:

1.  **Content is encrypted on disk**: Even if someone downloads the files, they cannot play them without the key.
2.  **Access is controlled via Tokens**: Every video segment request requires a valid, short-lived JWT signed by the server.
3.  **Screen Recording is Deterred**: A dynamic, bouncing watermark displays the user's ID and timestamp, making leaks traceable.
4.  **Downloads are Disabled**: The UI prevents right-clicking and hides download controls.

---

## 🏗️ Architecture

### High-Level Data Flow

1.  **Authentication**:
    - The **Client** requests an access token from `POST /auth/token`.
    - The **Server** validates the user and issues a signed **JWT** (JSON Web Token).
2.  **Playback Initialization**:
    - The **Client** initializes **Shaka Player**.
    - It configures a "Request Filter" to inject the `Authorization: Bearer <token>` header into _every_ network request (manifests, keys, and video segments).
3.  **Secure Streaming**:
    - The player requests the master playlist (`access token` acts as the gate key).
    - The **Server** verifies the token in the header. If valid, it serves the encrypted content.
    - The browser's **CDM** (Content Decryption Module) handles the decryption using the AES-128 key (which is also protected behind the auth (or backend proxy) layer).

---

## 📂 Project Structure

- **`client/`**: React frontend.
  - `src/App.jsx`: Main logic for Shaka Player, Token fetching, and Watermarking.
- **`server/`**: Node.js Express backend.
  - `index.js`: Handles Auth (`/auth/token`), serves static encrypted content (`/content/aes`), and validates tokens.
- **`scripts/`**: Automation scripts.
  - `process.js`: Generates dummy video content if missing.
  - `process-aes.js`: Encrypts the video using Standard AES-128 (FFmpeg).
  - `env.js`: Configuration for tool paths.
- **`content/`**: Storage for generated video files (encrypted HLS .m3u8 and .m4s segments).
- **`tools/`**: Directory for local binaries (FFmpeg, Shaka Packager) to avoid global dependency issues.

---

## 🛠️ Prerequisites & Setup

### 1. Install Node.js

Ensure you have [Node.js](https://nodejs.org/) installed (v14+ recommended).

### 2. Configure Tools (Critical)

This project uses local binaries in the `tools/` folder to remain portable.

1.  **FFmpeg**:
    - Download from [ffmpeg.org](https://ffmpeg.org/download.html).
    - Place `ffmpeg.exe` in: `root/Poc/tools/ffmpeg/ffmpeg.exe`
2.  **Shaka Packager**:
    - Download from [GitHub Releases](https://github.com/shaka-project/shaka-packager/releases).
    - Rename to `packager.exe` (Windows) or `packager` (Mac/Linux).
    - Place in: `root/Poc/tools/shaka-packager/packager.exe`

---

## 🏃‍♂️ How to Run

### Step 1: Install Dependencies

Open a terminal in the `Poc` folder.

```bash
# Install Server dependencies
cd server
npm install

# Install Client dependencies
cd ../client
npm install
```

### Step 2: Generate & Encrypt Content

Go back to the `Poc` root directory.

1.  **Generate Dummy Video** (if you don't have one):
    This script generates `content/input.mp4`.

    ```bash
    node scripts/process.js
    ```

    _(Note: This also generates a Widevine version which you can ignore for this AES demo)._

2.  **Encrypt for the App (AES-128)**:
    This script takes `input.mp4` and creates the encrypted HLS stream in `content/aes/`.

    ```bash
    node scripts/process-aes.js
    ```

    _Output: You should see "AES-128 HLS Packaging Complete!" and files in `content/aes/`._

### Step 3: Start the Server

```bash
cd server
node index.js
```

_Server runs at: `http://localhost:3000`_

### Step 4: Start the Client

Open a new terminal window.

```bash
cd client
npm run dev
```

_Client runs at: `http://localhost:5173`_

---

## 🔒 Security Implementation Details

### 1. Watermarking (`client/src/App.jsx`)

- **Logic**: A `setInterval` updates a timestamp every second. A nested `setTimeout` loop shows a watermark div at a random `top`/`left` percentage every 10 seconds, stays for 5 seconds, then hides.
- **Goal**: Hard to crop out, identifies the leaked source.

### 2. JWT Protection (`server/index.js`)

- **Token Generation**: `POST /auth/token` creates a token valid for only **10 minutes**.
- **Middleware**: `verifyToken` function checks `req.headers.authorization`.
- **Scope**: Applied to `/content/aes/*`. If you try to open the `.m3u8` file in a browser directly without the token, it will fail (403 Forbidden).

### 3. Encryption (`scripts/process-aes.js`)

- Uses **FFmpeg** with standard AES-128 encryption.
- **Keys**: Generates a **random 16-byte key** and IV using Node.js `crypto` module.
- **Security**: The key is stored in `content/aes/enc.key` and served via the secure backend (`http://localhost:3000/content/aes/enc.key`).

---

## ❓ Troubleshooting

- **"Input file not found"**:
  - You must run `node scripts/process.js` first to generate the `content/input.mp4` file.
- **"Command not found"**:
  - Check that you placed `ffmpeg.exe` and `packager.exe` in the correct `tools/` subdirectories.
- **Video fails to load (403 Forbidden)**:
  - Check the Server terminal logs. It usually means the Token expired or wasn't sent. Refresh the page to get a new token.
- **CORS Errors**:
  - Ensure `server/index.js` has `app.use(cors())` enabled (it is by default).

---

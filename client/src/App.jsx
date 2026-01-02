import React, { useEffect, useRef, useState, useCallback } from "react";
import shaka from "shaka-player/dist/shaka-player.ui";
import "shaka-player/dist/controls.css";
import "./App.css";

function App() {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [error, setError] = useState(null);
  const [token, setToken] = useState(null);

  // Watermark State
  const [watermarkPos, setWatermarkPos] = useState({ top: 10, left: 10 });
  const [timestamp, setTimestamp] = useState(new Date().toLocaleTimeString());
  const [showWatermark, setShowWatermark] = useState(false);

  // ----------------------------------------------------
  // 1. Fetch Token on Startup
  // ----------------------------------------------------
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const res = await fetch("http://localhost:3000/auth/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: "subscriber_12345" }),
        });
        const data = await res.json();
        setToken(data.token);
      } catch (err) {
        setError("Failed to obtain access token");
      }
    };
    fetchToken();
  }, []);

  // ----------------------------------------------------
  // 2. Initialize Player once Token is ready
  // ----------------------------------------------------
  useEffect(() => {
    if (!token) return;

    let player;

    const initPlayer = async () => {
      // Create a Player instance.
      player = new shaka.Player(videoRef.current);
      window.player = player;

      player.addEventListener("error", onErrorEvent);

      // Initialize Shaka UI Overlay
      const ui = new shaka.ui.Overlay(
        player,
        containerRef.current,
        videoRef.current
      );
      ui.configure({
        controlPanelElements: [
          "play_pause",
          "time_and_duration",
          "volume",
          "fullscreen",
          "overflow_menu",
        ],
      });

      // ----------------------------------------------------
      // Security: Inject Authorization Header
      // ----------------------------------------------------
      player.getNetworkingEngine().registerRequestFilter((type, request) => {
        // Add Bearer token to ALL requests (Manifest, Segment, Key)
        request.headers["Authorization"] = `Bearer ${token}`;
      });

      // Try to load the AES-128 encrypted manifest
      try {
        await player.load("http://localhost:3000/content/aes/playlist.m3u8");
        console.log("Secure Video Loaded!");
      } catch (e) {
        onError(e);
      }
    };

    const onErrorEvent = (event) => onError(event.detail);
    const onError = (error) => {
      console.error("Error", error);
      setError(`Error code: ${error.code} - ${error.message}`);
    };

    initPlayer();

    return () => {
      if (player) player.destroy();
    };
  }, [token]);

  // ----------------------------------------------------
  // 3. Dynamic Watermark Logic (Flash every 10s)
  // ----------------------------------------------------
  useEffect(() => {
    // Update timestamp every second
    const timeInterval = setInterval(() => {
      setTimestamp(new Date().toLocaleTimeString());
    }, 1000);

    let currentTimeoutId; // To keep track of the active timeout

    const scheduleWatermark = () => {
      // 1. Wait 10 seconds (or random interval)
      const delay = 10000; // 10 seconds

      currentTimeoutId = setTimeout(() => {
        // 2. Randomize Position
        const top = Math.floor(Math.random() * 80) + 10; // 10% to 90%
        const left = Math.floor(Math.random() * 80) + 10;
        setWatermarkPos({ top, left });

        // 3. Show Watermark
        setShowWatermark(true);

        // 4. Hide after 5 seconds
        currentTimeoutId = setTimeout(() => {
          setShowWatermark(false);
          // 5. Schedule next appearance
          scheduleWatermark();
        }, 5000);
      }, delay);
    };

    scheduleWatermark();

    return () => {
      clearInterval(timeInterval);
      clearTimeout(currentTimeoutId); // Clear any pending timeout
    };
  }, []);

  // ----------------------------------------------------
  // 4. Disable Context Menu (Right Click)
  // ----------------------------------------------------
  const handleContextMenu = (e) => {
    e.preventDefault();
  };

  return (
    <div className="App" onContextMenu={handleContextMenu}>
      <h1>Secure Self-Hosted Streaming</h1>
      <p>AES-128 Encryption + Dynamic Watermarking</p>

      {error && <div className="error">{error}</div>}
      {!token && !error && <div className="loading">Authenticating...</div>}

      <div
        ref={containerRef}
        className="video-container"
        // Prevent generic download actions if possible
        onContextMenu={(e) => e.preventDefault()}
      >
        <video
          ref={videoRef}
          width="800"
          autoPlay
          muted
          // Disable default download button in Chrome
          controlsList="nodownload"
        />

        {/* Watermark Overlay */}
        <div
          className="watermark"
          style={{
            top: `${watermarkPos.top}%`,
            left: `${watermarkPos.left}%`,
            opacity: showWatermark ? 1 : 0, // Fade in/out
          }}
        >
          <span className="user-id">User: subscriber_12345</span>
          <span className="timestamp">{timestamp}</span>
        </div>
      </div>

      <div className="info">
        <h3>Security Features Active:</h3>
        <ul>
          <li>
            <strong>Encryption:</strong> AES-128 HLS (Key protected by backend)
          </li>
          <li>
            <strong>Network:</strong> Signed JWT Token required for every
            segment
          </li>
          <li>
            <strong>Visual:</strong> Dynamic Bouncing Watermark
          </li>
          <li>
            <strong>UI:</strong> Right-click disabled, Download controls hidden
          </li>
        </ul>
      </div>
    </div>
  );
}

export default App;

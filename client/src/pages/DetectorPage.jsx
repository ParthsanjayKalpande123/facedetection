import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/http";
import { buildSummary, getDominant, normalizeScores } from "../utils/detectorEngine";

export default function DetectorPage() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const prevFrameRef = useRef(null);
  const [running, setRunning] = useState(false);
  const [timeline, setTimeline] = useState([]);
  const [permissionMsg, setPermissionMsg] = useState("Camera not started");
  const [live, setLive] = useState({ anxious: 0, confused: 0, proud: 0, overall: 0, dominant: "Neutral" });

  const releaseCamera = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setRunning(false);
  };

  useEffect(() => () => releaseCamera(), []);

  const analyzeFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let brightnessSum = 0;
    for (let i = 0; i < frame.length; i += 4) {
      brightnessSum += (frame[i] + frame[i + 1] + frame[i + 2]) / 3;
    }

    const brightness = brightnessSum / (frame.length / 4);
    let motion = 0;
    if (prevFrameRef.current) {
      const prev = prevFrameRef.current;
      for (let i = 0; i < frame.length; i += 16) {
        motion += Math.abs(frame[i] - prev[i]);
      }
      motion /= frame.length / 16;
    }
    prevFrameRef.current = frame;

    const anxious = Math.min(1, motion / 60);
    const confused = Math.min(1, Math.abs(120 - brightness) / 120 + motion / 120);
    const proud = Math.max(0, Math.min(1, 1 - anxious * 0.7 - confused * 0.3));
    const scores = normalizeScores({ anxious, confused, proud });
    const dominant = getDominant(scores);
    const overall = Math.round((1 - anxious * 0.5) * 100);

    const point = {
      timestamp: new Date().toISOString(),
      emotion: dominant,
      anxious: scores.anxious,
      confused: scores.confused,
      proud: scores.proud,
      overall,
    };

    setLive({ ...scores, overall, dominant });
    setTimeline((prev) => [...prev.slice(-299), point]);
  };

  const startCamera = async () => {
    if (!navigator.onLine) {
      setPermissionMsg("Offline mode: detector works, saving may fail until internet restores.");
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setPermissionMsg("Camera permission granted.");
      setRunning(true);
      intervalRef.current = setInterval(analyzeFrame, 500);
    } catch {
      setPermissionMsg("Camera permission denied or unavailable.");
    }
  };

  const stopCamera = async (status = "completed", failureReason = "") => {
    releaseCamera();

    if (timeline.length) {
      const summary = buildSummary(timeline);
      try {
        await api.post("/sessions", {
          status,
          timeline,
          summary,
          meta: {
            browser: navigator.userAgentData?.brands?.[0]?.brand || "Unknown",
            networkStatus: navigator.onLine ? "online" : "offline",
            cameraPermissionState: permissionMsg.includes("granted") ? "granted" : "denied",
            failureReason,
          },
        });
      } catch {
        // User should still complete flow; admin can see missing data through session counts.
      }
    }

    setTimeline([]);
    navigate("/user/thank-you");
  };

  return (
    <section className="card">
      <h1>Interview Stress Detector</h1>
      <p className="guideline">
        Keep your face centered, use front light, avoid heavy movement, and stop when your interview ends.
      </p>
      <p>{permissionMsg}</p>

      <div className="camera-wrap">
        <video ref={videoRef} muted playsInline className="camera-feed" />
        <canvas ref={canvasRef} className="hidden" />
      </div>

      <div className="btn-row">
        {!running ? (
          <button className="btn" onClick={startCamera}>Start Camera</button>
        ) : (
          <button className="btn btn-danger" onClick={() => stopCamera("completed", "")}>Stop Interview</button>
        )}
      </div>

      <div className="stats-grid detector-grid">
        <article><h3>Anxious</h3><p>{Math.round(live.anxious * 100)}%</p></article>
        <article><h3>Confused</h3><p>{Math.round(live.confused * 100)}%</p></article>
        <article><h3>Proud</h3><p>{Math.round(live.proud * 100)}%</p></article>
        <article><h3>Dominant</h3><p>{live.dominant}</p></article>
        <article><h3>Overall</h3><p>{live.overall}%</p></article>
      </div>
    </section>
  );
}

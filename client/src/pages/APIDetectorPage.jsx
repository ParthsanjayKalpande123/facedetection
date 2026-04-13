import React, { useRef, useEffect, useState } from 'react';
import useFacialDetectionAPI from '../hooks/useFacialDetectionAPI';
import './APIDetectorPage.css';

/**
 * Example component showing how to use the Facial Expression Detection API
 * This replaces the desktop Python app - now runs in the browser with a Python backend
 */

const APIDetectorPage = () => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [apiConnected, setApiConnected] = useState(false);
  const [frameCount, setFrameCount] = useState(0);
  const [currentDetection, setCurrentDetection] = useState(null);

  const {
    detectEmotion,
    getSessionData,
    getSessionSummary,
    resetSession,
    checkHealth,
    sessionData,
    summary,
    isLoading,
    error,
  } = useFacialDetectionAPI('http://localhost:5000');

  // Check API connectivity on mount
  useEffect(() => {
    const checkConnection = async () => {
      const isHealthy = await checkHealth();
      setApiConnected(isHealthy);
    };
    checkConnection();
  }, [checkHealth]);

  // Start video stream
  useEffect(() => {
    const startVideo = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error('Camera access denied:', err);
        alert('Please allow camera access');
      }
    };
    startVideo();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Main detection loop
  useEffect(() => {
    if (!isDetecting || !apiConnected) return;

    const detectFrame = async () => {
      if (!videoRef.current || !canvasRef.current) return;

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const video = videoRef.current;

      // Draw video frame to canvas
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Send to API
        try {
          const result = await detectEmotion(canvas);
          if (result) {
            setCurrentDetection(result);
            setFrameCount(prev => prev + 1);
          }
        } catch (err) {
          console.error('Detection error:', err);
        }
      }

      // Continue loop
      requestAnimationFrame(detectFrame);
    };

    const frameId = requestAnimationFrame(detectFrame);
    return () => cancelAnimationFrame(frameId);
  }, [isDetecting, apiConnected, detectEmotion]);

  const handleStartDetection = async () => {
    if (!apiConnected) {
      alert('API not connected. Make sure the Flask server is running on http://localhost:5000');
      return;
    }
    setIsDetecting(true);
    setFrameCount(0);
    await resetSession();
  };

  const handleStopDetection = async () => {
    setIsDetecting(false);
    await getSessionSummary();
  };

  const handleReset = async () => {
    setIsDetecting(false);
    setFrameCount(0);
    setCurrentDetection(null);
    await resetSession();
  };

  return (
    <div className="api-detector-container">
      <div className="api-detector-header">
        <h1>🎥 Facial Expression Detector (API Powered)</h1>
        <div className={`api-status ${apiConnected ? 'connected' : 'disconnected'}`}>
          {apiConnected ? '✓ API Connected' : '✗ API Disconnected'}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="detector-canvas-area">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="detector-video"
          style={{ display: 'none' }}
        />
        <canvas ref={canvasRef} className="detector-canvas" />

        {currentDetection && (
          <div className="detection-overlay">
            {currentDetection.status === 'warming_up' && (
              <div className="warmup-indicator">
                <p>Calibrating... {currentDetection.progress}%</p>
              </div>
            )}
            {currentDetection.status === 'success' && (
              <div className="detection-info">
                <div className={`emotion-badge emotion-${currentDetection.emotion.toLowerCase()}`}>
                  {currentDetection.emotion}
                </div>
                <div className="confidence">{currentDetection.confidence}%</div>
              </div>
            )}
            {currentDetection.status === 'no_face' && (
              <div className="no-face-indicator">No Face Detected</div>
            )}
          </div>
        )}
      </div>

      <div className="detector-controls">
        <button
          onClick={handleStartDetection}
          disabled={isDetecting || !apiConnected}
          className="btn btn-primary"
        >
          Start Detection
        </button>
        <button
          onClick={handleStopDetection}
          disabled={!isDetecting}
          className="btn btn-danger"
        >
          Stop Detection
        </button>
        <button
          onClick={handleReset}
          className="btn btn-secondary"
        >
          Reset
        </button>
      </div>

      {/* Real-time Scores Display */}
      {currentDetection && currentDetection.status === 'success' && (
        <div className="scores-panel">
          <h3>Real-time Emotion Scores</h3>
          <div className="score-grid">
            <div className="score-item">
              <span>Anxious</span>
              <div className="score-bar">
                <div
                  className="score-fill anxious"
                  style={{ width: `${currentDetection.scores.anxious}%` }}
                />
              </div>
              <div className="score-value">{currentDetection.scores.anxious.toFixed(1)}%</div>
            </div>
            <div className="score-item">
              <span>Confused</span>
              <div className="score-bar">
                <div
                  className="score-fill confused"
                  style={{ width: `${currentDetection.scores.confused}%` }}
                />
              </div>
              <div className="score-value">{currentDetection.scores.confused.toFixed(1)}%</div>
            </div>
            <div className="score-item">
              <span>Proud</span>
              <div className="score-bar">
                <div
                  className="score-fill proud"
                  style={{ width: `${currentDetection.scores.proud}%` }}
                />
              </div>
              <div className="score-value">{currentDetection.scores.proud.toFixed(1)}%</div>
            </div>
          </div>
          <div className="meta-info">
            <p>Overall Confidence: <strong>{currentDetection.overall_confidence}%</strong></p>
            <p>Blink Rate: <strong>{currentDetection.blink_bpm.toFixed(1)} BPM</strong></p>
            <p>Frames: <strong>{frameCount}</strong></p>
          </div>
        </div>
      )}

      {/* Session Summary */}
      {summary && (
        <div className="summary-panel">
          <h3>📊 Session Summary</h3>
          <div className="summary-grid">
            <div className="summary-item">
              <label>Duration</label>
              <value>{summary.session_duration}</value>
            </div>
            <div className="summary-item">
              <label>Total Frames</label>
              <value>{summary.total_frames}</value>
            </div>
            <div className="summary-item">
              <label>Dominant Emotion</label>
              <value>{summary.most_dominant_emotion}</value>
            </div>
            <div className="summary-item">
              <label>Anxious</label>
              <value>{summary.final_anxious.toFixed(1)}%</value>
            </div>
            <div className="summary-item">
              <label>Confused</label>
              <value>{summary.final_confused.toFixed(1)}%</value>
            </div>
            <div className="summary-item">
              <label>Proud</label>
              <value>{summary.final_proud.toFixed(1)}%</value>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default APIDetectorPage;

# Facial Expression Detection API Integration Guide

## Overview

This guide explains how to convert your Python facial expression detector into a REST API and integrate it with your MERN web application.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    MERN Web Application                          │
│  ┌──────────────┐  ┌────────────────────────┐                  │
│  │  React UI    │  │  useFacialDetectionAPI │                  │
│  │  (Browser)   │  │  (Custom Hook)         │                  │
│  └──────┬───────┘  └───────────┬────────────┘                  │
│         │                      │                                 │
│         └──────────────┬───────┘                                 │
│                        │ (HTTP REST)                             │
└────────────────────────┼─────────────────────────────────────────┘
                         │
                    POST /api/detect
                    GET  /api/session
                    GET  /api/session/summary
                         │
┌────────────────────────┼─────────────────────────────────────────┐
│                        ▼                                          │
│           ┌──────────────────────────┐                           │
│           │   Flask API              │                           │
│           │   (detector_api.py)      │                           │
│           └──────────────────────────┘                           │
│                        │                                         │
│         ┌──────────────┼──────────────┐                          │
│         ▼              ▼              ▼                          │
│    ┌─────────┐  ┌──────────┐  ┌────────────┐                   │
│    │ OpenCV  │  │ MediaPipe│  │  Rolling   │                   │
│    │ (Video) │  │(Landmarks)  │ Statistics │                   │
│    └─────────┘  └──────────┘  └────────────┘                   │
│                                                                  │
│    Python Desktop Server (Port 5000)                            │
└──────────────────────────────────────────────────────────────────┘
```

## Setup Instructions

### 1. Install Flask API Dependencies

```bash
# Install required packages
pip install -r detector_requirements.txt
```

### 2. Start the Flask API Server

```bash
# From the project root directory
python detector_api.py
```

You should see:
```
Starting Facial Expression Detection API...
Available endpoints:
  GET  /api/health - Health check
  POST /api/detect - Process frame (send base64 image)
  GET  /api/session - Get current session data
  ...
API running on http://localhost:5000
```

### 3. Update Frontend Configuration

In your React app, make sure the API URL in your components matches the server:

```javascript
// client/src/pages/APIDetectorPage.jsx
const { detectEmotion, ... } = useFacialDetectionAPI('http://localhost:5000');
```

### 4. Use in Your React Components

#### Basic Usage (Hook)

```javascript
import useFacialDetectionAPI from '../hooks/useFacialDetectionAPI';

function MyComponent() {
  const {
    detectEmotion,
    getSessionData,
    getSessionSummary,
    resetSession,
    isLoading,
    error,
  } = useFacialDetectionAPI('http://localhost:5000');

  const handleDetect = async () => {
    const canvas = canvasRef.current;
    const result = await detectEmotion(canvas);
    console.log(result);
    // {
    //   status: "success",
    //   emotion: "Anxious",
    //   confidence: 75,
    //   scores: { anxious: 68.5, confused: 20.1, proud: 11.4 },
    //   ...
    // }
  };

  return (
    <div>
      <button onClick={handleDetect}>Detect Emotion</button>
      {error && <div>{error}</div>}
    </div>
  );
}
```

## API Endpoints

### 1. **Health Check**
```http
GET /api/health
```
Check if API is running.

**Response:**
```json
{
  "status": "API is running",
  "timestamp": "2024-04-13T10:30:45.123456"
}
```

---

### 2. **Process Frame** ⭐ (Main Endpoint)
```http
POST /api/detect
Content-Type: application/json

{
  "frame": "base64_encoded_image_data"
}
```

**Request:**
- `frame`: Base64-encoded JPEG image (required)

**Response (Success):**
```json
{
  "status": "success",
  "emotion": "Anxious",
  "confidence": 75,
  "overall_confidence": 82,
  "scores": {
    "anxious": 68.5,
    "confused": 20.1,
    "proud": 11.4
  },
  "blink_bpm": 24.5,
  "frame_count": 250,
  "timestamp": "2024-04-13T10:30:50.123456"
}
```

**Response (Warming up):**
```json
{
  "status": "warming_up",
  "progress": 45,
  "frame_count": 54
}
```

**Response (No face):**
```json
{
  "status": "no_face",
  "emotion": "No Face Detected",
  "confidence": 0,
  "overall_confidence": 40,
  "timestamp": "2024-04-13T10:30:51.123456"
}
```

---

### 3. **Get Session Data**
```http
GET /api/session
```
Get current session statistics.

**Response:**
```json
{
  "frame_count": 250,
  "current_emotion": "Anxious",
  "current_confidence": 75,
  "overall_confidence": 82,
  "emotion_count": 250,
  "dominant_counter": {
    "Anxious": 120,
    "Confused": 80,
    "Proud": 50
  },
  "session_duration_sec": 12.5
}
```

---

### 4. **Get Emotion History**
```http
GET /api/session/history?limit=100
```
Get emotion detection history.

**Query Parameters:**
- `limit`: Number of latest frames to retrieve (default: 100)

**Response:**
```json
{
  "history": [
    {
      "timestamp": "2024-04-13T10:30:50.123456",
      "emotion": "Anxious",
      "anxious": 0.685,
      "confused": 0.201,
      "proud": 0.114,
      "overall": 82
    },
    ...
  ],
  "total_frames": 250
}
```

---

### 5. **Get Session Summary** ⭐ (Final Results)
```http
GET /api/session/summary
```
Get final session summary (call when done).

**Response:**
```json
{
  "session_duration": "2m 5s",
  "total_frames": 250,
  "most_dominant_emotion": "Anxious",
  "dominant_emotion_count": 120,
  "final_anxious": 52.4,
  "final_confused": 31.2,
  "final_proud": 16.4,
  "emotion_history": [...]
}
```

---

### 6. **Reset Session**
```http
POST /api/session/reset
```
Clear current session and start fresh.

**Response:**
```json
{
  "status": "Session reset",
  "timestamp": "2024-04-13T10:31:00.123456"
}
```

---

## Integration Examples

### Example 1: Simple Frame Processing
```javascript
import useFacialDetectionAPI from '../hooks/useFacialDetectionAPI';

function SimpleDetector() {
  const { detectEmotion } = useFacialDetectionAPI();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const captureFrame = async () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0);
    
    const result = await detectEmotion(canvas);
    console.log(`Emotion: ${result.emotion}, Confidence: ${result.confidence}%`);
  };

  return (
    <>
      <video ref={videoRef} autoPlay />
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <button onClick={captureFrame}>Detect Emotion</button>
    </>
  );
}
```

### Example 2: Real-time Detection Loop
```javascript
useEffect(() => {
  if (!isDetecting) return;

  const frameId = setInterval(async () => {
    const result = await detectEmotion(canvasRef.current);
    if (result.status === 'success') {
      setEmotion(result.emotion);
      setScores(result.scores);
    }
  }, 100); // Process every 100ms

  return () => clearInterval(frameId);
}, [isDetecting, detectEmotion]);
```

### Example 3: Session Management
```javascript
const startSession = async () => {
  await resetSession(); // Clear old data
  setIsDetecting(true);
};

const endSession = async () => {
  setIsDetecting(false);
  const summary = await getSessionSummary();
  
  // Send to backend
  await fetch('/api/sessions', {
    method: 'POST',
    body: JSON.stringify(summary)
  });
};
```

---

## Troubleshooting

### API Connection Failed
```
Error: Failed to fetch http://localhost:5000/api/detect
```

**Solution:**
1. Make sure Flask server is running: `python detector_api.py`
2. Check if port 5000 is available: `netstat -ano | findstr :5000`
3. Verify CORS is enabled (it is by default in the API)

### "Warming up..." State Lasts Too Long
The API needs 120 frames to calibrate. This is ~2 seconds at 30fps.
- Ensure good lighting
- Keep face steady in frame
- Wait for calibration to complete

### Low Confidence Scores
- Improve lighting
- Ensure face is centered and clearly visible
- Check camera quality
- Increase session duration for better baseline

### Base64 Image Encoding Issues
```javascript
// Convert Canvas to Base64
const base64 = canvas.toDataURL('image/jpeg').split(',')[1];

// OR from Blob
const blob = await canvasToBlob(canvas);
const base64 = await blobToBase64(blob);
```

---

## Performance Considerations

| Metric | Value |
|--------|-------|
| Frame Processing Time | ~50-100ms |
| API Response Time | ~100-150ms |
| Warmup Frames | 120 (~2-4 sec) |
| Min Session Time | 60 frames (~1 sec) |
| Recommended FPS | 10-15 fps |

**Tips:**
- ✅ Process frames every 100ms (10fps) for good performance
- ✅ Use lower resolution for faster processing
- ✅ Handle errors gracefully
- ❌ Don't spam frames faster than API can process

---

## CORS Configuration

If deploying to different domain, update Flask:

```python
# In detector_api.py
from flask_cors import CORS

CORS(app, resources={
    r"/api/*": {
        "origins": ["https://yourdomain.com"],
        "methods": ["GET", "POST"],
        "allow_headers": ["Content-Type"]
    }
})
```

---

## Deployment Options

### Option 1: Local Development
```bash
python detector_api.py  # Runs on http://localhost:5000
```

### Option 2: Production with Gunicorn
```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 detector_api:app
```

### Option 3: Docker
```dockerfile
FROM python:3.9
WORKDIR /app
COPY detector_requirements.txt .
RUN pip install -r detector_requirements.txt
COPY detector_api.py .
EXPOSE 5000
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "detector_api:app"]
```

---

## License & Notes

This API wraps the original facial expression detection algorithm created for interview stress analysis. All credit for the ML pipeline goes to the original detector implementation.

Make sure to use responsibly and ethically! 🔒

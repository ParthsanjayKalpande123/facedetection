"""
Flask API for Facial Expression Detection
Wraps the CV2/MediaPipe detector into a REST API
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import cv2
import mediapipe as mp
import numpy as np
from collections import deque, Counter
import time
from datetime import datetime
import base64
import threading

app = Flask(__name__)
CORS(app)

# ========================== MediaPipe Setup ==========================
mp_face_mesh = mp.solutions.face_mesh
face_mesh = mp_face_mesh.FaceMesh(
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.7,
    min_tracking_confidence=0.7,
)

# ========================== Landmarks ==========================
LEFT_EYE = [33, 160, 158, 133, 153, 144]
RIGHT_EYE = [362, 385, 387, 263, 373, 380]

# ========================== Configuration ==========================
ROLLING_WINDOW = 300
WARMUP_FRAMES = 120
EAR_THRESHOLD = 0.18
EAR_CONSEC_FRAMES = 3
BLINK_WINDOW_SEC = 15

INC = 0.35
DECAY = 0.15
CONFIRM_THRESHOLD = 1.8

EMA_ALPHA = 0.3

# ========================== Rolling Statistics ==========================
class RollingStat:
    def __init__(self, maxlen=ROLLING_WINDOW):
        self.buf = deque(maxlen=maxlen)

    def push(self, value):
        self.buf.append(value)

    def zscore(self, value):
        if len(self.buf) < 40:
            return 0.0
        mu = np.mean(self.buf)
        std = np.std(self.buf) + 1e-6
        return (value - mu) / std

    def is_ready(self):
        return len(self.buf) >= 80


# ========================== Session Manager ==========================
class DetectionSession:
    def __init__(self):
        self.stats = {
            "ear":         RollingStat(),
            "brow_asym":   RollingStat(),
            "brow_raise":  RollingStat(),
            "lip_thick":   RollingStat(),
            "mouth_open":  RollingStat(),
            "pitch":       RollingStat(),
        }
        
        self.eye_closed_count = 0
        self.blink_times = deque()
        self.ema_ear = 0.0
        self.frame_count = 0
        
        self.emotion_buffer = deque(maxlen=20)
        self.current_emotion = "Warming up..."
        self.current_confidence = 0
        self.overall_confidence = 100
        
        self.counters = {"Anxious": 0.0, "Confused": 0.0, "Proud": 0.0}
        
        self.session_start_time = time.time()
        self.emotion_history = []
        self.dominant_counter = Counter()

    def reset(self):
        """Reset session"""
        for s in self.stats.values():
            s.buf.clear()
        for k in self.counters:
            self.counters[k] = 0.0
        self.emotion_buffer.clear()
        self.blink_times.clear()
        self.eye_closed_count = 0
        self.ema_ear = 0.0
        self.frame_count = 0
        self.current_emotion = "Warming up..."
        self.current_confidence = 0
        self.overall_confidence = 100
        self.session_start_time = time.time()
        self.emotion_history = []
        self.dominant_counter = Counter()

# Global session
current_session = DetectionSession()

# ========================== Helpers ==========================
def get_point(lm, idx, W, H):
    return np.array([lm[idx].x * W, lm[idx].y * H])


def calc_ear(lm, eye_idx, W, H):
    p = [get_point(lm, i, W, H) for i in eye_idx]
    A = np.linalg.norm(p[1] - p[5])
    B = np.linalg.norm(p[2] - p[4])
    C = np.linalg.norm(p[0] - p[3])
    return (A + B) / (2.0 * C + 1e-6)


def calc_mar(lm, W, H):
    p13 = get_point(lm, 13, W, H)
    p14 = get_point(lm, 14, W, H)
    p0  = get_point(lm, 0,  W, H)
    p17 = get_point(lm, 17, W, H)
    vertical = np.linalg.norm(p13 - p14)
    horizontal = np.linalg.norm(p0 - p17)
    return vertical / (horizontal + 1e-6)


def head_pitch(lm, W, H):
    nose = get_point(lm, 1, W, H)
    l_eye = get_point(lm, 33, W, H)
    r_eye = get_point(lm, 263, W, H)
    chin = get_point(lm, 152, W, H)
    eye_mid_y = (l_eye[1] + r_eye[1]) / 2
    face_h = abs(chin[1] - eye_mid_y) + 1e-6
    return (nose[1] - eye_mid_y) / face_h


def extract_features(lm, W, H):
    face_w = np.linalg.norm(get_point(lm, 234, W, H) - get_point(lm, 454, W, H))
    if face_w < 15:
        return None

    avg_ear = (calc_ear(lm, LEFT_EYE, W, H) + calc_ear(lm, RIGHT_EYE, W, H)) / 2
    mar = calc_mar(lm, W, H)

    l_brow_y = np.mean([get_point(lm, i, W, H)[1] for i in [70, 63, 105]])
    r_brow_y = np.mean([get_point(lm, i, W, H)[1] for i in [300, 293, 334]])
    brow_asym = abs(l_brow_y - r_brow_y) / face_w

    l_eye_y = get_point(lm, 33, W, H)[1]
    r_eye_y = get_point(lm, 263, W, H)[1]
    brow_raise = ((l_eye_y - l_brow_y) + (r_eye_y - r_brow_y)) / 2 / face_w

    lip_thick = np.linalg.norm(get_point(lm, 0, W, H) - get_point(lm, 17, W, H)) / face_w

    pitch = head_pitch(lm, W, H)

    return {
        "ear": avg_ear,
        "brow_asym": brow_asym,
        "brow_raise": brow_raise,
        "lip_thick": lip_thick,
        "mouth_open": mar,
        "pitch": pitch,
    }


def classify_emotion(features, blink_bpm, stats):
    z = {k: stats[k].zscore(features[k]) for k in features}

    anxious_score = 0.0
    if blink_bpm > 28:      anxious_score += 0.55
    elif blink_bpm > 22:    anxious_score += 0.30
    if z["lip_thick"] < -1.8:  anxious_score += 0.5
    elif z["lip_thick"] < -1.1: anxious_score += 0.35

    confused_score = 0.0
    if z["brow_asym"] > 1.7:   confused_score += 0.5
    if z["brow_raise"] > 0.75: confused_score += 0.3
    if z["mouth_open"] > 0.55: confused_score += 0.25

    proud_score = 1.0 if (z["pitch"] < -1.4 and features["mouth_open"] < 0.35) else 0.0

    scores = {"Anxious": anxious_score, "Confused": confused_score, "Proud": proud_score}
    firing = {k: v >= 0.5 for k, v in scores.items()}
    return firing, scores, z


def calculate_overall_confidence(live_scores, counters, blink_bpm, best_emotion):
    if best_emotion == "Neutral":
        base = 95
    else:
        dominant_score = live_scores.get(best_emotion, 0.0)
        counter_strength = min(counters.get(best_emotion, 0.0) / CONFIRM_THRESHOLD, 1.0)
        base = int(dominant_score * 70 + counter_strength * 30)

    blink_penalty = max(0, (blink_bpm - 18) * 1.2)
    overall = max(30, min(100, base - blink_penalty))
    return int(overall)


# ========================== API Routes ==========================

@app.route('/api/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({"status": "API is running", "timestamp": datetime.now().isoformat()}), 200


@app.route('/api/detect', methods=['POST'])
def detect():
    """
    Process a single frame and return emotion detection
    Expected: JSON with 'frame' (base64 encoded image)
    """
    try:
        data = request.json
        if not data or 'frame' not in data:
            return jsonify({"error": "Missing 'frame' in request"}), 400

        # Decode base64 image
        frame_data = base64.b64decode(data['frame'])
        nparr = np.frombuffer(frame_data, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if frame is None:
            return jsonify({"error": "Invalid frame data"}), 400

        H, W = frame.shape[:2]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = face_mesh.process(rgb)

        blink_bpm = 0.0
        live_scores = {"Anxious": 0.0, "Confused": 0.0, "Proud": 0.0}
        best_emotion = "Neutral"
        
        if results.multi_face_landmarks:
            lm = results.multi_face_landmarks[0].landmark
            feat = extract_features(lm, W, H)

            if feat:
                current_session.frame_count += 1

                current_ear = feat["ear"]
                current_session.ema_ear = EMA_ALPHA * current_ear + (1 - EMA_ALPHA) * current_session.ema_ear if current_session.ema_ear > 0 else current_ear
                feat["ear"] = current_session.ema_ear

                for k, v in feat.items():
                    current_session.stats[k].push(v)

                now = time.time()
                if current_session.ema_ear < EAR_THRESHOLD:
                    current_session.eye_closed_count += 1
                else:
                    if current_session.eye_closed_count >= EAR_CONSEC_FRAMES:
                        current_session.blink_times.append(now)
                    current_session.eye_closed_count = 0

                while current_session.blink_times and now - current_session.blink_times[0] > BLINK_WINDOW_SEC:
                    current_session.blink_times.popleft()

                blink_bpm = len(current_session.blink_times) * 60.0 / BLINK_WINDOW_SEC

                # Warmup phase
                if current_session.frame_count < WARMUP_FRAMES:
                    return jsonify({
                        "status": "warming_up",
                        "progress": int(current_session.frame_count / WARMUP_FRAMES * 100),
                        "frame_count": current_session.frame_count
                    }), 200

                # Ready to classify
                if all(s.is_ready() for s in current_session.stats.values()):
                    firing, live_scores, z_values = classify_emotion(feat, blink_bpm, current_session.stats)

                    for emo in current_session.counters:
                        if firing[emo]:
                            current_session.counters[emo] = min(current_session.counters[emo] + INC, CONFIRM_THRESHOLD + 0.6)
                        else:
                            current_session.counters[emo] = max(current_session.counters[emo] - DECAY, 0.0)

                    active = {e for e in current_session.counters if current_session.counters[e] >= CONFIRM_THRESHOLD}
                    best_emotion = max(active, key=lambda e: current_session.counters[e]) if active else "Neutral"

                    current_session.current_confidence = int(live_scores.get(best_emotion, 1.0) * 100) if best_emotion != "Neutral" else 100
                    current_session.emotion_buffer.append((best_emotion, current_session.current_confidence))

                    if current_session.emotion_buffer:
                        current_session.current_emotion, current_session.current_confidence = max(
                            current_session.emotion_buffer, key=lambda x: list(current_session.emotion_buffer).count(x)
                        )

                    current_session.overall_confidence = calculate_overall_confidence(
                        live_scores, current_session.counters, blink_bpm, best_emotion
                    )

                    # Record for history
                    timestamp = datetime.now().isoformat()
                    current_session.emotion_history.append({
                        "timestamp": timestamp,
                        "emotion": best_emotion,
                        "anxious": live_scores['Anxious'],
                        "confused": live_scores['Confused'],
                        "proud": live_scores['Proud'],
                        "overall": current_session.overall_confidence
                    })
                    current_session.dominant_counter[best_emotion] += 1

                    return jsonify({
                        "status": "success",
                        "emotion": best_emotion,
                        "confidence": current_session.current_confidence,
                        "overall_confidence": current_session.overall_confidence,
                        "scores": {
                            "anxious": round(live_scores['Anxious'] * 100, 1),
                            "confused": round(live_scores['Confused'] * 100, 1),
                            "proud": round(live_scores['Proud'] * 100, 1)
                        },
                        "blink_bpm": round(blink_bpm, 1),
                        "frame_count": current_session.frame_count,
                        "timestamp": timestamp
                    }), 200

        # No face detected
        return jsonify({
            "status": "no_face",
            "emotion": "No Face Detected",
            "confidence": 0,
            "overall_confidence": 40,
            "timestamp": datetime.now().isoformat()
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/api/session', methods=['GET'])
def get_session():
    """Get current session data"""
    return jsonify({
        "frame_count": current_session.frame_count,
        "current_emotion": current_session.current_emotion,
        "current_confidence": current_session.current_confidence,
        "overall_confidence": current_session.overall_confidence,
        "emotion_count": len(current_session.emotion_history),
        "dominant_counter": dict(current_session.dominant_counter),
        "session_duration_sec": round(time.time() - current_session.session_start_time, 1)
    }), 200


@app.route('/api/session/summary', methods=['GET'])
def get_summary():
    """Get final session summary"""
    if not current_session.emotion_history:
        return jsonify({
            "error": "No data recorded",
            "dominant_emotion": "Neutral",
            "final_anxious": 0,
            "final_confused": 0,
            "final_proud": 0
        }), 200

    emotion_counts = Counter(e['emotion'] for e in current_session.emotion_history)
    most_dominant = emotion_counts.most_common(1)[0][0] if emotion_counts else "Neutral"

    total_anxious = sum(e['anxious'] for e in current_session.emotion_history)
    total_confused = sum(e['confused'] for e in current_session.emotion_history)
    total_proud = sum(e['proud'] for e in current_session.emotion_history)

    total_conf_sum = total_anxious + total_confused + total_proud + 1e-6

    session_duration = time.time() - current_session.session_start_time
    minutes = int(session_duration // 60)
    seconds = int(session_duration % 60)

    return jsonify({
        "session_duration": f"{minutes}m {seconds}s",
        "total_frames": len(current_session.emotion_history),
        "most_dominant_emotion": most_dominant,
        "dominant_emotion_count": emotion_counts[most_dominant],
        "final_anxious": round((total_anxious / total_conf_sum) * 100, 1),
        "final_confused": round((total_confused / total_conf_sum) * 100, 1),
        "final_proud": round((total_proud / total_conf_sum) * 100, 1),
        "emotion_history": current_session.emotion_history[-100:]  # Last 100 frames
    }), 200


@app.route('/api/session/reset', methods=['POST'])
def reset_session():
    """Reset the current session"""
    current_session.reset()
    return jsonify({"status": "Session reset", "timestamp": datetime.now().isoformat()}), 200


@app.route('/api/session/history', methods=['GET'])
def get_history():
    """Get emotion history"""
    limit = request.args.get('limit', 100, type=int)
    return jsonify({
        "history": current_session.emotion_history[-limit:],
        "total_frames": len(current_session.emotion_history)
    }), 200


if __name__ == '__main__':
    print("Starting Facial Expression Detection API...")
    print("Available endpoints:")
    print("  GET  /api/health - Health check")
    print("  POST /api/detect - Process frame (send base64 image)")
    print("  GET  /api/session - Get current session data")
    print("  GET  /api/session/history - Get emotion history")
    print("  GET  /api/session/summary - Get final summary")
    print("  POST /api/session/reset - Reset session")
    print("\nAPI running on http://localhost:5000")
    
    app.run(debug=True, host='0.0.0.0', port=5000, threaded=True)

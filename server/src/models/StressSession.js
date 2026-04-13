const mongoose = require("mongoose");

const stressSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["completed", "aborted", "failure", "offline"],
      default: "completed",
    },
    summary: {
      dominantEmotion: { type: String, default: "Neutral" },
      finalAnxious: { type: Number, default: 0 },
      finalConfused: { type: Number, default: 0 },
      finalProud: { type: Number, default: 0 },
      confidenceOverallAvg: { type: Number, default: 0 },
      framesAnalyzed: { type: Number, default: 0 },
      sessionDurationSec: { type: Number, default: 0 },
    },
    timeline: [
      {
        timestamp: String,
        emotion: String,
        anxious: Number,
        confused: Number,
        proud: Number,
        overall: Number,
      },
    ],
    meta: {
      browser: String,
      userAgent: String,
      networkStatus: String,
      cameraPermissionState: String,
      failureReason: String,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("StressSession", stressSessionSchema);

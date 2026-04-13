const StressSession = require("../models/StressSession");
const { summarizeSession } = require("../services/stressClassifier");

const createSession = async (req, res, next) => {
  try {
    const { timeline = [], status = "completed", meta = {} } = req.body;

    const summary = summarizeSession(timeline);

    const session = await StressSession.create({
      userId: req.user._id,
      status,
      timeline,
      summary,
      meta: {
        browser: meta.browser || "",
        userAgent: req.headers["user-agent"] || "",
        networkStatus: meta.networkStatus || "unknown",
        cameraPermissionState: meta.cameraPermissionState || "unknown",
        failureReason: meta.failureReason || "",
      },
    });

    res.status(201).json({ message: "Session stored", session });
  } catch (error) {
    next(error);
  }
};

const getMySessions = async (req, res, next) => {
  try {
    const sessions = await StressSession.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("summary status createdAt");

    res.status(200).json({ sessions });
  } catch (error) {
    next(error);
  }
};

module.exports = { createSession, getMySessions };

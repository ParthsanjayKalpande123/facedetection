const User = require("../models/User");
const StressSession = require("../models/StressSession");

const getDashboard = async (_req, res, next) => {
  try {
    const [userCount, adminCount, sessionCount, latestSessions] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "admin" }),
      StressSession.countDocuments({}),
      StressSession.find({})
        .sort({ createdAt: -1 })
        .limit(25)
        .populate("userId", "name email role")
        .select("summary status createdAt userId meta.networkStatus"),
    ]);

    res.status(200).json({
      stats: { userCount, adminCount, sessionCount },
      latestSessions,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboard };

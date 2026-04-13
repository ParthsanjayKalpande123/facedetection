const express = require("express");
const { createSession, getMySessions } = require("../controllers/sessionController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, createSession);
router.get("/mine", protect, getMySessions);

module.exports = router;

const jwt = require("jsonwebtoken");
const validator = require("validator");
const User = require("../models/User");

const buildToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const register = async (req, res, next) => {
  try {
    const { name, email, password, adminSecret } = req.body;

    if (!name || !email || !password) {
      const error = new Error("Name, email and password are required");
      error.statusCode = 400;
      throw error;
    }

    if (!validator.isEmail(email)) {
      const error = new Error("Invalid email format");
      error.statusCode = 400;
      throw error;
    }

    if (!validator.isStrongPassword(password, { minSymbols: 0 })) {
      const error = new Error("Use stronger password (8+, uppercase, lowercase, number)");
      error.statusCode = 400;
      throw error;
    }

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      const error = new Error("Email already registered");
      error.statusCode = 409;
      throw error;
    }

    const role =
      adminSecret && process.env.ADMIN_REGISTRATION_SECRET && adminSecret === process.env.ADMIN_REGISTRATION_SECRET
        ? "admin"
        : "user";

    const user = await User.create({
      name: validator.escape(name.trim()),
      email: email.toLowerCase().trim(),
      password,
      role,
    });

    const token = buildToken(user);

    res.status(201).json({
      message: "Registration successful",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      const error = new Error("Email and password are required");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");
    if (!user) {
      const error = new Error("Invalid credentials");
      error.statusCode = 401;
      throw error;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const error = new Error("Invalid credentials");
      error.statusCode = 401;
      throw error;
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = buildToken(user);

    res.status(200).json({
      message: "Login successful",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res) => {
  res.status(200).json({ user: sanitizeUser(req.user) });
};

module.exports = { register, login, getMe };

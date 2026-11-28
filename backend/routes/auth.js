const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const { protect } = require("../middleware/auth");

const router = express.Router();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  return typeof secret === "string" && secret.length >= 32 ? secret : null;
};

const bodyObject = (body) =>
  body && typeof body === "object" && !Array.isArray(body) ? body : {};

const authError = (res, error, fallback) => {
  if (error.code === 11000) {
    return res.status(409).json({ message: "Email already registered" });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: "Please check the submitted details" });
  }
  console.error(fallback, error.message);
  return res.status(500).json({ message: "Unable to complete the request" });
};

router.post("/register", async (req, res) => {
  const { name, email, password } = bodyObject(req.body);

  if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Name, email and password are required" });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanName || cleanName.length > 80) {
    return res.status(400).json({ message: "Name must be between 1 and 80 characters" });
  }
  if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 254) {
    return res.status(400).json({ message: "Please enter a valid email address" });
  }
  if (password.length < 6 || password.length > 128) {
    return res.status(400).json({ message: "Password must be at least 6 characters and no more than 128 characters" });
  }

  try {
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: await bcrypt.hash(password, 10),
      role: "student",
    });

    return res.status(201).json({
      message: "Registration successful!",
      user: { id: String(user._id), name: user.name, email: user.email },
    });
  } catch (error) {
    return authError(res, error, "Registration failed:");
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = bodyObject(req.body);
  if (typeof email !== "string" || typeof password !== "string" || !email.trim()) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const secret = getJwtSecret();
  if (!secret) {
    return res.status(503).json({ message: "Authentication is not configured" });
  }

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign({ id: String(user._id) }, secret, { expiresIn: "1d" });
    return res.status(200).json({
      message: "Login successful!",
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role || "student",
      },
    });
  } catch (error) {
    return authError(res, error, "Login failed:");
  }
});

router.get("/me", protect, (req, res) => {
  res.status(200).json({ user: req.user });
});

// JWTs are stateless; clients end the session by removing the token.
router.post("/logout", protect, (req, res) => {
  res.status(200).json({ message: "Logged out successfully" });
});

module.exports = router;

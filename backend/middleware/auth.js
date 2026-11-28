const jwt = require("jsonwebtoken");
const User = require("../models/user");

const protect = async (req, res, next) => {
  const authorization = req.headers.authorization || "";
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if (!match) {
    return res.status(401).json({ message: "Please log in to continue" });
  }

  const secret = process.env.JWT_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return res.status(503).json({ message: "Authentication is not configured" });
  }

  try {
    const decoded = jwt.verify(match[1], secret);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "Account no longer exists" });

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role || "student",
    };
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    return next(error);
  }
};

const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  return next();
};

module.exports = { protect, adminOnly };

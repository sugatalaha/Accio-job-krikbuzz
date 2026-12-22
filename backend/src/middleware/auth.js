import jwt from "jsonwebtoken";

const secret = process.env.JWT_SECRET || "change-me-in-production";
export const authCookieName = "krikbuzz_token";
export const verifyToken = (token) => jwt.verify(token, secret);

export const tokenFor = (user) =>
  jwt.sign(
    { id: user.id, role: user.role, email: user.email, name: user.name },
    secret,
    { expiresIn: "7d" },
  );

const tokenFromRequest = (req) => {
  const cookieToken = req.cookies?.[authCookieName];
  if (cookieToken) return cookieToken;
  const authorization = req.headers.authorization || "";
  return authorization.replace(/^Bearer\s+/i, "") || null;
};

// Runs for every request. Public routes may have no cookie, but a present
// cookie must always contain a valid JWT.
export const validateCookie = (req, res, next) => {
  const token = tokenFromRequest(req);
  if (!token) return next();
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    res.clearCookie(authCookieName);
    res.status(401).json({ error: "Invalid or expired authentication cookie" });
  }
};

export const requireAuth = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  next();
};

export const requireRole = (requiredRole) => (req, res, next) => {
  if (req.user?.role !== requiredRole) {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
};

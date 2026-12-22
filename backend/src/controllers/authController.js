import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { pool } from "../db/index.js";
import { authCookieName, tokenFor } from "../middleware/auth.js";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const signup = async (req, res) => {
  try {
    const values = z
      .object({
        email: z.string().email(),
        password: z.string().min(6),
        name: z.string().min(1),
      })
      .parse(req.body);
    const passwordHash = await bcrypt.hash(values.password, 10);
    const result = await pool.query(
      "INSERT INTO users(id,email,password_hash,name,role) VALUES($1,$2,$3,$4,'fan') RETURNING id,email,name,role",
      [
        crypto.randomUUID(),
        values.email.toLowerCase(),
        passwordHash,
        values.name,
      ],
    );
    const user = result.rows[0];
    const token = tokenFor(user);
    res.cookie(authCookieName, token, cookieOptions);
    res.status(201).json({ token, user });
  } catch (error) {
    res.status(error.name === "ZodError" ? 400 : 409).json({
      error:
        error.name === "ZodError"
          ? "Invalid signup data"
          : "Email already exists",
    });
  }
};

export const login = async (req, res) => {
  const values = z
    .object({ email: z.string().email(), password: z.string() })
    .safeParse(req.body);
  if (!values.success)
    return res.status(400).json({ error: "Invalid login data" });
  const result = await pool.query("SELECT * FROM users WHERE email=$1", [
    values.data.email.toLowerCase(),
  ]);
  if (
    !result.rowCount ||
    !(await bcrypt.compare(values.data.password, result.rows[0].password_hash))
  ) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const { password_hash: _passwordHash, ...user } = result.rows[0];
  const token = tokenFor(user);
  res.cookie(authCookieName, token, cookieOptions);
  res.json({ token, user });
};

export const logout = (_req, res) => {
  res.clearCookie(authCookieName);
  res.json({ status: "ok" });
};

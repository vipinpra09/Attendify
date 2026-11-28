import jwt from "jsonwebtoken";
import type { Context, Next } from "hono";
import { pool } from "./db";

export type Role = "ADMIN" | "TEACHER" | "STUDENT";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  personId: string | null;
  createdAt: string;
}

export class ApiError extends Error {
  status: number;
  errors: string[] | null;

  constructor(status: number, message: string, errors?: string[]) {
    super(message);
    this.status = status;
    this.errors = errors ?? null;
  }
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || "attendify-local-dev-secret-key-at-least-32-chars";
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    getJwtSecret(),
    { expiresIn: "12h" }
  );
}

export function verifyToken(token: string): { sub: string } {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded === "string" || !decoded.sub) {
    throw new ApiError(401, "Your session has expired. Please log in again.");
  }
  return { sub: decoded.sub };
}

export async function requireAuth(c: Context, next: Next): Promise<Response | void> {
  const header = c.req.header("Authorization");
  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Your session has expired. Please log in again.");
  }
  const token = header.slice(7);
  let sub: string;
  try {
    sub = verifyToken(token).sub;
  } catch {
    throw new ApiError(401, "Your session has expired. Please log in again.");
  }

  const { rows } = await pool.query<{
    id: string;
    name: string;
    email: string;
    role: Role;
    person_id: string | null;
    created_at: Date | string;
  }>("SELECT id, name, email, role, person_id, created_at FROM users WHERE id = $1", [sub]);

  if (rows.length === 0) {
    throw new ApiError(401, "Your session has expired. Please log in again.");
  }

  const row = rows[0];
  c.set("user", {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    personId: row.person_id,
    createdAt: new Date(row.created_at).toISOString(),
  } satisfies AuthUser);

  await next();
}

export function currentUser(c: Context): AuthUser {
  const user = c.get("user") as AuthUser | undefined;
  if (!user) throw new ApiError(401, "Your session has expired. Please log in again.");
  return user;
}

export function requireAdmin(c: Context): AuthUser {
  const user = currentUser(c);
  if (user.role !== "ADMIN") {
    throw new ApiError(403, "You don't have permission to perform this action.");
  }
  return user;
}

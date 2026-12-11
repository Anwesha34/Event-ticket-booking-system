import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { AppDatabase } from '../db/database';
import type { AuthTokenPayload, SafeUser, UserRole } from '../types';
import { AppError } from '../utils/errors';

const registerSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).trim().min(1, 'Name is required').max(120),
  email: z.string({ required_error: 'Email is required' }).trim().email('Valid email is required'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters'),
  role: z.enum(['user', 'admin']).optional(),
  adminInviteCode: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).trim().email('Valid email is required'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

interface RawUserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: SafeUser;
}

/**
 * Handles user registration, credential verification, and JWT issuance.
 */
export class AuthService {
  private readonly db: AppDatabase;
  private readonly jwtSecret: string;
  private readonly adminInviteCode?: string;

  constructor(db: AppDatabase, jwtSecret: string, adminInviteCode?: string) {
    this.db = db;
    this.jwtSecret = jwtSecret;
    this.adminInviteCode = adminInviteCode;
  }

  public async register(input: unknown): Promise<AuthResponse> {
    const parsed = registerSchema.parse(input);
    const normalizedEmail = parsed.email.toLowerCase();

    let assignedRole: UserRole = 'user';
    if (parsed.adminInviteCode) {
      if (!this.adminInviteCode || parsed.adminInviteCode !== this.adminInviteCode) {
        throw new AppError(403, 'Invalid admin invite code');
      }
      assignedRole = 'admin';
    } else if (parsed.role === 'admin') {
      throw new AppError(403, 'Cannot self-assign admin role without a valid admin invite code');
    }

    const existing = this.db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(normalizedEmail) as { id: number } | undefined;

    if (existing) {
      throw new AppError(409, 'Email is already registered');
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);
    const createdAt = new Date().toISOString();

    const result = this.db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(parsed.name, normalizedEmail, passwordHash, assignedRole, createdAt);

    const user: SafeUser = {
      id: Number(result.lastInsertRowid),
      name: parsed.name,
      email: normalizedEmail,
      role: assignedRole,
    };

    return {
      token: this.signToken(user),
      user,
    };
  }

  public async login(input: unknown): Promise<AuthResponse> {
    const parsed = loginSchema.parse(input);
    const normalizedEmail = parsed.email.toLowerCase();

    const row = this.db
      .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?')
      .get(normalizedEmail) as RawUserRow | undefined;

    if (!row) {
      throw new AppError(401, 'Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(parsed.password, row.password_hash);
    if (!passwordMatches) {
      throw new AppError(401, 'Invalid email or password');
    }

    const user: SafeUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
    };

    return {
      token: this.signToken(user),
      user,
    };
  }

  private signToken(user: SafeUser): string {
    const payload: AuthTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    };

    return jwt.sign(payload, this.jwtSecret, { expiresIn: '24h' });
  }
}

import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthTokenPayload, SafeUser, UserRole } from '../types';
import { AppError } from '../utils/errors';

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

/**
 * Verifies the Bearer JWT in the Authorization header and attaches `req.user`.
 */
export function createAuthMiddleware(jwtSecret: string) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError(401, 'Authentication token is required'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError(401, 'Authentication token is required'));
      return;
    }

    try {
      const decoded = jwt.verify(token, jwtSecret) as unknown as AuthTokenPayload;
      if (!decoded || typeof decoded.sub !== 'number' || !decoded.email || !decoded.role) {
        next(new AppError(401, 'Invalid authentication token'));
        return;
      }

      req.user = {
        id: decoded.sub,
        email: decoded.email,
        role: decoded.role as UserRole,
        name: decoded.name,
      };
      next();
    } catch {
      next(new AppError(401, 'Invalid or expired authentication token'));
    }
  };
}

/**
 * Restricts route access to users with the `admin` role.
 */
export function requireAdmin(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new AppError(401, 'Authentication required'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new AppError(403, 'Admin privileges are required for this action'));
    return;
  }
  next();
}

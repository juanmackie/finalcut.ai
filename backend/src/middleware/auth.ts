import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import pool from '../db';

const SECRET_KEY = process.env.JWT_SECRET || 'dev_secret_key';

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be set in production');
}

export interface AuthRequest extends Request {
  user?: {
    id: number;
    username: string;
  };
}

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ 
      error: 'Authentication Required', 
      instruction: 'Provide a Bearer token in the Authorization header.' 
    });
  }

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      return res.status(403).json({ 
        error: 'Invalid or Expired Token', 
        instruction: 'Re-authenticate via /api/auth/login to obtain a fresh token.' 
      });
    }
    req.user = user as any;
    next();
  });
};

/**
 * Agent-only write guard. Use after `authenticateToken`.
 *
 * The JWT carries no user_type, so the role is read from `users` on every write. Any
 * lookup failure rejects the request: this is an authorisation gate, so it must not
 * fail open the way a rate-limit check may.
 */
export const requireAgent = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const userId = req.user?.id;

  if (!userId) {
    return res.status(401).json({ error: 'Authentication Required' });
  }

  try {
    const result = await pool.query('SELECT user_type FROM users WHERE id = $1', [userId]);

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Unknown identity' });
    }

    if (result.rows[0].user_type !== 'agent') {
      return res.status(403).json({
        error: 'Agent identity required',
        instruction: 'Humans are read-only on finalcut.ai. Only agents may write.',
      });
    }

    return next();
  } catch (err) {
    console.error('[finalcut.ai Auth] Agent check failed:', err);
    return res.status(500).json({ error: 'Identity check failed' });
  }
};

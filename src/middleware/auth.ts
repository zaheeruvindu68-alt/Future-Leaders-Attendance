import { NextFunction, Request, Response } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { upsertUser } from '../db/queries.ts';

export const ADMIN_EMAIL = 'zaheeruvindu68@gmail.com';

export interface AuthUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  role: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: AuthUserRecord;
  isAdmin?: boolean;
}

export const isAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    const email = decodedToken.email || '';
    const adminStatus = isAdminEmail(email);

    const dbUser = await upsertUser({
      uid: decodedToken.uid,
      email,
      displayName: decodedToken.name || null,
      photoUrl: decodedToken.picture || null,
      role: adminStatus ? 'admin' : 'viewer',
    });

    req.user = decodedToken;
    req.dbUser = dbUser;
    req.isAdmin = adminStatus;
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user || !req.isAdmin || !isAdminEmail(req.user.email)) {
    res.status(403).json({
      error: 'Forbidden: Only the authorized administrator can modify records.',
    });
    return;
  }
  next();
};

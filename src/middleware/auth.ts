import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';

export interface AppUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  isVerifiedStudent: boolean;
}

export interface AuthRequest extends Request {
  decodedToken?: DecodedIdToken;
  appUser?: AppUser;
}

async function resolveBearerUser(req: AuthRequest): Promise<AppUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const decoded = await adminAuth.verifyIdToken(token);
  req.decodedToken = decoded;

  const email = decoded.email || `${decoded.uid}@users.kosmakan.sby`;
  const name = decoded.name || email.split('@')[0];
  const synced = await getOrCreateUser(decoded.uid, email, name);
  req.appUser = synced;
  return synced;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await resolveBearerUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Silakan login dengan Google terlebih dahulu.' });
    }
    return next();
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return res.status(401).json({ error: 'Sesi login tidak valid atau kedaluwarsa.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  try {
    await resolveBearerUser(req);
  } catch {
    // Proceed anonymously if optional token is invalid or missing
  }
  return next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = req.appUser ?? (await resolveBearerUser(req));
    if (!user) {
      return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    }
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Akses khusus moderator/admin.' });
    }
    return next();
  } catch (error) {
    console.error('Admin verification failed:', error);
    return res.status(401).json({ error: 'Verifikasi admin gagal.' });
  }
};

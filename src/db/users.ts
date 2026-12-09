import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export const ADMIN_EMAILS = new Set([
  'muhrizaldhanidarmawan@gmail.com',
]);

export function isStudentEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith('.ac.id') || normalized.includes('.ac.id');
}

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}

export async function getOrCreateUser(uid: string, email: string, name?: string) {
  const safeEmail = email.trim().toLowerCase();
  const displayName = (name && name.trim()) || safeEmail.split('@')[0] || 'Mahasiswa';
  const role = isAdminEmail(safeEmail) ? 'admin' : 'user';
  const isVerifiedStudent = isStudentEmail(safeEmail);

  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        name: displayName,
        role,
        isVerifiedStudent,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          name: displayName,
          isVerifiedStudent,
          ...(role === 'admin' ? { role: 'admin' } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Failed to upsert user:', error);
    throw new Error('Gagal menyinkronkan profil pengguna.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to query user by uid:', error);
    throw new Error('Gagal memuat data pengguna.', { cause: error });
  }
}

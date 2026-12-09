import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  countUserSubmissionsToday,
  createEditSuggestion,
  createPlaceReport,
  createPlaceSubmission,
  deletePlaceById,
  getAdminQueue,
  getPlaceDetailById,
  handleEditSuggestion,
  listApprovedPlaces,
  listCampuses,
  listUserSubmissions,
  moderatePlace,
  resolveReport,
  upsertPlaceReview,
} from './src/db/places.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  buildGoogleMapsDirectionsUrl,
  estimateTravelMinutes,
  haversineMeters,
  isSafePhotoUrl,
  sanitizeWhatsAppNumber,
} from './src/utils/geo.ts';
import type { RouteResult } from './src/types/kosmakan.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DAILY_SUBMISSION_LIMIT = 5;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Simple in-memory route cache (max 200 entries) to preserve OSRM quota
const routeCache = new Map<string, { data: RouteResult; expiresAt: number }>();

const createPlaceSchema = z
  .object({
    type: z.enum(['kos', 'food']),
    name: z.string().trim().min(3, 'Nama tempat minimal 3 karakter').max(120),
    address: z.string().trim().min(5, 'Alamat lengkap minimal 5 karakter').max(240),
    area: z.string().trim().min(2, 'Area/kelurahan wajib diisi').max(80),
    description: z.string().trim().max(600).default(''),
    lat: z.number().min(-7.55, 'Koordinat di luar area Surabaya').max(-7.1),
    lng: z.number().min(112.55, 'Koordinat di luar area Surabaya').max(112.95),
    priceMin: z.number().int().min(1000, 'Harga minimal tidak valid').max(20000000),
    priceMax: z.number().int().min(1000, 'Harga maksimal tidak valid').max(25000000),
    contactWa: z.string().trim().max(30).nullable().optional(),
    photos: z.array(z.string()).max(5, 'Maksimal 5 foto').default([]),
    autoApprove: z.boolean().optional(),
    kosDetail: z
      .object({
        gender: z.enum(['putra', 'putri', 'campur']),
        facilities: z.array(z.string().max(40)).max(12).default([]),
        roomsAvailable: z.number().int().min(0).max(200).default(1),
      })
      .optional(),
    foodDetail: z
      .object({
        category: z.enum(['nasi', 'mie', 'penyetan', 'soto_rawon', 'kopi_warkop', 'warteg']),
        isHalal: z.boolean().default(true),
        openHours: z.string().trim().min(3).max(60).default('08:00 - 21:00'),
        signatureMenu: z.string().trim().max(160).default(''),
      })
      .optional(),
  })
  .refine((val) => val.priceMax >= val.priceMin, {
    message: 'Harga maksimal harus lebih besar atau sama dengan harga minimal',
    path: ['priceMax'],
  });

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Komentar minimal 5 karakter').max(500),
});

const reportSchema = z.object({
  reason: z.string().trim().min(3, 'Pilih alasan laporan').max(100),
  details: z.string().trim().max(400).default(''),
  reporterName: z.string().trim().max(80).optional(),
});

const editSuggestionSchema = z.object({
  proposedPriceMin: z.number().int().min(1000).max(20000000).nullable().optional(),
  proposedPriceMax: z.number().int().min(1000).max(25000000).nullable().optional(),
  proposedContactWa: z.string().trim().max(30).nullable().optional(),
  proposedNote: z.string().trim().min(5, 'Jelaskan perubahan yang diusulkan').max(400),
});

const moderatePlaceSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  rejectionReason: z.string().trim().max(300).nullable().optional(),
  name: z.string().trim().min(3).max(120).optional(),
  address: z.string().trim().min(5).max(240).optional(),
  priceMin: z.number().int().min(1000).max(20000000).optional(),
  priceMax: z.number().int().min(1000).max(25000000).optional(),
  contactWa: z.string().trim().max(30).nullable().optional(),
  verifyNow: z.boolean().optional(),
});

export const app = express();

app.use(express.json({ limit: '8mb' }));

  // 1. Campuses
  app.get('/api/campuses', async (_req, res) => {
    try {
      const data = await listCampuses();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat daftar kampus.' });
    }
  });

  // 2. Current authenticated profile
  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.appUser });
  });

  // 3. Public approved places
  app.get('/api/places', async (_req, res) => {
    try {
      const data = await listApprovedPlaces();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat daftar tempat.' });
    }
  });

  // 4. Current user's own submissions (pending/approved/rejected)
  app.get('/api/my-submissions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await listUserSubmissions(req.appUser!.uid);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat kiriman Anda.' });
    }
  });

  // 5. Place detail + reviews
  app.get('/api/places/:id', optionalAuth, async (req: AuthRequest, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID tempat tidak valid.' });
    }
    try {
      const detail = await getPlaceDetailById(
        id,
        req.appUser?.uid,
        req.appUser?.role === 'admin'
      );
      if (!detail) {
        return res.status(404).json({ error: 'Tempat tidak ditemukan.' });
      }
      return res.json(detail);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal memuat detail tempat.' });
    }
  });

  // 6. Submit new place (FR-15, FR-16, FR-20)
  app.post('/api/places', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createPlaceSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return res.status(400).json({
        error: firstIssue?.message || 'Data formulir belum lengkap.',
      });
    }

    const body = parsed.data;
    const safePhotos = body.photos.filter(isSafePhotoUrl).slice(0, 5);
    const sanitizedWa = sanitizeWhatsAppNumber(body.contactWa);

    if (body.type === 'kos' && !body.kosDetail) {
      return res.status(400).json({ error: 'Detail kos (tipe & fasilitas) wajib diisi.' });
    }
    if (body.type === 'food' && !body.foodDetail) {
      return res.status(400).json({ error: 'Detail tempat makan wajib diisi.' });
    }

    try {
      // FR-20: daily rate limit per user (admins exempt)
      if (req.appUser!.role !== 'admin') {
        const countToday = await countUserSubmissionsToday(req.appUser!.uid);
        if (countToday >= DAILY_SUBMISSION_LIMIT) {
          return res.status(429).json({
            error: `Batas maksimal ${DAILY_SUBMISSION_LIMIT} kiriman per hari telah tercapai. Coba lagi besok.`,
          });
        }
      }

      const isAdminAutoApprove =
        req.appUser!.role === 'admin' && Boolean(body.autoApprove);

      const created = await createPlaceSubmission({
        type: body.type,
        name: body.name,
        address: body.address,
        area: body.area,
        description: body.description,
        lat: body.lat,
        lng: body.lng,
        priceMin: body.priceMin,
        priceMax: body.priceMax,
        contactWa: sanitizedWa,
        createdByUid: req.appUser!.uid,
        status: isAdminAutoApprove ? 'approved' : 'pending',
        photos: safePhotos,
        kosDetail: body.kosDetail,
        foodDetail: body.foodDetail,
      });

      return res.status(201).json({
        place: created,
        message: isAdminAutoApprove
          ? 'Listing berhasil ditambahkan dan langsung tayang di peta.'
          : 'Kiriman berhasil dikirim dan menunggu moderasi admin.',
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal menyimpan kiriman.' });
    }
  });

  // 7. Submit or update review (FR-21, FR-22)
  app.post('/api/places/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID tempat tidak valid.' });
    }

    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Ulasan tidak valid.',
      });
    }

    try {
      const review = await upsertPlaceReview({
        placeId: id,
        userUid: req.appUser!.uid,
        authorName: req.appUser!.name,
        isVerifiedStudent: req.appUser!.isVerifiedStudent,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      });
      return res.status(201).json({ review });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal menyimpan ulasan.' });
    }
  });

  // 8. Report inaccurate/outdated listing (FR-18)
  app.post('/api/places/:id/reports', optionalAuth, async (req: AuthRequest, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID tempat tidak valid.' });
    }

    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Laporan belum lengkap.',
      });
    }

    try {
      const saved = await createPlaceReport({
        placeId: id,
        reporterUid: req.appUser?.uid ?? null,
        reporterName: req.appUser?.name || parsed.data.reporterName || 'Mahasiswa',
        reason: parsed.data.reason,
        details: parsed.data.details,
      });
      return res.status(201).json({
        report: saved,
        message: 'Laporan diterima. Terima kasih membantu menjaga keakuratan data.',
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal mengirim laporan.' });
    }
  });

  // 9. Suggest edit to existing listing (FR-19)
  app.post('/api/places/:id/edits', requireAuth, async (req: AuthRequest, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID tempat tidak valid.' });
    }

    const parsed = editSuggestionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Usulan perubahan belum lengkap.',
      });
    }

    try {
      const saved = await createEditSuggestion({
        placeId: id,
        userUid: req.appUser!.uid,
        authorName: req.appUser!.name,
        proposedPriceMin: parsed.data.proposedPriceMin ?? null,
        proposedPriceMax: parsed.data.proposedPriceMax ?? null,
        proposedContactWa: sanitizeWhatsAppNumber(parsed.data.proposedContactWa),
        proposedNote: parsed.data.proposedNote,
      });
      return res.status(201).json({
        editSuggestion: saved,
        message: 'Usulan perubahan berhasil dikirim untuk ditinjau moderator.',
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal mengirim usulan perubahan.' });
    }
  });

  // 10. Route proxy (OSRM with in-memory cache + geodesic fallback + Google Maps deep link)
  app.get('/api/route', async (req, res) => {
    const fromLat = Number(req.query.fromLat);
    const fromLng = Number(req.query.fromLng);
    const toLat = Number(req.query.toLat);
    const toLng = Number(req.query.toLng);

    const coordsValid =
      [fromLat, fromLng, toLat, toLng].every(Number.isFinite) &&
      fromLat >= -8 &&
      fromLat <= -6.8 &&
      toLat >= -8 &&
      toLat <= -6.8 &&
      fromLng >= 112 &&
      fromLng <= 113.5 &&
      toLng >= 112 &&
      toLng <= 113.5;

    if (!coordsValid) {
      return res.status(400).json({ error: 'Koordinat rute tidak valid.' });
    }

    const cacheKey = `${fromLat.toFixed(4)},${fromLng.toFixed(4)}->${toLat.toFixed(4)},${toLng.toFixed(4)}`;
    const cached = routeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json(cached.data);
    }

    const googleMapsUrl = buildGoogleMapsDirectionsUrl(fromLat, fromLng, toLat, toLng);
    const fallbackMeters = haversineMeters(fromLat, fromLng, toLat, toLng);
    const fallbackEstimate = estimateTravelMinutes(fallbackMeters);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
      const response = await fetch(osrmUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'KosMakanSby/1.0' },
      });
      clearTimeout(timeout);

      if (response.ok) {
        const json: any = await response.json();
        const route = json?.routes?.[0];
        if (route && Array.isArray(route.geometry?.coordinates)) {
          const distanceMeters = Math.round(route.distance);
          const drivingMinutes = Math.max(1, Math.round(route.duration / 60));
          const walkingMinutes = Math.max(1, Math.round(distanceMeters / 75));
          const result: RouteResult = {
            distanceMeters,
            walkingMinutes,
            drivingMinutes,
            geometry: route.geometry.coordinates,
            source: 'osrm',
            googleMapsUrl,
          };
          if (routeCache.size > 200) routeCache.clear();
          routeCache.set(cacheKey, { data: result, expiresAt: Date.now() + 1000 * 60 * 30 });
          return res.json(result);
        }
      }
    } catch {
      // Gracefully fall back to geodesic estimate if OSRM is unavailable
    }

    const midLat = (fromLat + toLat) / 2 + (toLng - fromLng) * 0.08;
    const midLng = (fromLng + toLng) / 2 - (toLat - fromLat) * 0.08;
    const fallbackResult: RouteResult = {
      distanceMeters: Math.round(fallbackMeters * 1.2),
      walkingMinutes: fallbackEstimate.walkingMinutes,
      drivingMinutes: fallbackEstimate.drivingMinutes,
      geometry: [
        [fromLng, fromLat],
        [midLng, midLat],
        [toLng, toLat],
      ],
      source: 'estimate',
      googleMapsUrl,
    };
    return res.json(fallbackResult);
  });

  // 11. Admin moderation endpoints (FR-17, FR-18, FR-19)
  app.get('/api/admin/queue', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const queue = await getAdminQueue();
      res.json(queue);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat antrean moderasi.' });
    }
  });

  app.patch('/api/admin/places/:id', requireAuth, requireAdmin, async (req, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID tempat tidak valid.' });
    }
    const parsed = moderatePlaceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Perubahan tidak valid.',
      });
    }
    try {
      const updated = await moderatePlace({
        placeId: id,
        ...parsed.data,
        contactWa:
          parsed.data.contactWa !== undefined
            ? sanitizeWhatsAppNumber(parsed.data.contactWa)
            : undefined,
      });
      if (!updated) {
        return res.status(404).json({ error: 'Listing tidak ditemukan.' });
      }
      return res.json({ place: updated });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal memperbarui listing.' });
    }
  });

  app.delete('/api/admin/places/:id', requireAuth, requireAdmin, async (req, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID tempat tidak valid.' });
    }
    try {
      const ok = await deletePlaceById(id);
      if (!ok) return res.status(404).json({ error: 'Listing tidak ditemukan.' });
      return res.json({ deleted: true });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal menghapus listing.' });
    }
  });

  app.patch('/api/admin/reports/:id', requireAuth, requireAdmin, async (req, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID laporan tidak valid.' });
    }
    const resolved = Boolean(req.body?.resolved);
    try {
      const updated = await resolveReport(id, resolved);
      if (!updated) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return res.json({ report: updated });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal memperbarui laporan.' });
    }
  });

  app.patch('/api/admin/edits/:id', requireAuth, requireAdmin, async (req, res) => {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'ID usulan tidak valid.' });
    }
    const action = req.body?.action;
    if (action !== 'apply' && action !== 'reject') {
      return res.status(400).json({ error: 'Aksi harus apply atau reject.' });
    }
    try {
      const updated = await handleEditSuggestion(id, action);
      if (!updated) return res.status(404).json({ error: 'Usulan perubahan tidak ditemukan.' });
      return res.json({ editSuggestion: updated });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Gagal memproses usulan perubahan.' });
    }
  });

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KosMakan Sby server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start KosMakan Sby server:', err);
    process.exit(1);
  });
}

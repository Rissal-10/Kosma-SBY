import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  campuses,
  editSuggestions,
  foodDetails,
  kosDetails,
  placePhotos,
  places,
  reports,
  reviews,
} from './schema.ts';
import type {
  AdminEditSuggestionItem,
  AdminQueueResponse,
  AdminReportItem,
  Campus,
  FoodCategory,
  KosGender,
  PlaceDetail,
  PlaceStatus,
  PlaceSummary,
  PlaceType,
} from '../types/kosmakan.ts';

export async function listCampuses(): Promise<Campus[]> {
  try {
    const rows = await db.select().from(campuses).orderBy(campuses.id);
    return rows;
  } catch (error) {
    console.error('listCampuses failed:', error);
    throw new Error('Gagal memuat daftar kampus.', { cause: error });
  }
}

async function hydratePlaces(
  placeRows: Array<typeof places.$inferSelect>
): Promise<PlaceSummary[]> {
  if (placeRows.length === 0) return [];
  const ids = placeRows.map((p) => p.id);

  const [kosRows, foodRows, photoRows, reviewStats] = await Promise.all([
    db.select().from(kosDetails).where(inArray(kosDetails.placeId, ids)),
    db.select().from(foodDetails).where(inArray(foodDetails.placeId, ids)),
    db
      .select()
      .from(placePhotos)
      .where(inArray(placePhotos.placeId, ids))
      .orderBy(placePhotos.sortOrder),
    db
      .select({
        placeId: reviews.placeId,
        avgRating: sql<number>`coalesce(avg(${reviews.rating})::float, 0)`,
        reviewCount: sql<number>`count(${reviews.id})::int`,
      })
      .from(reviews)
      .where(inArray(reviews.placeId, ids))
      .groupBy(reviews.placeId),
  ]);

  const kosMap = new Map(kosRows.map((k) => [k.placeId, k]));
  const foodMap = new Map(foodRows.map((f) => [f.placeId, f]));
  const photosMap = new Map<string, Array<{ id: string; url: string; sortOrder: number }>>();
  for (const ph of photoRows) {
    const arr = photosMap.get(ph.placeId) ?? [];
    arr.push({ id: ph.id, url: ph.url, sortOrder: ph.sortOrder });
    photosMap.set(ph.placeId, arr);
  }
  const statsMap = new Map(
    reviewStats.map((s) => [
      s.placeId,
      {
        avgRating: Number((s.avgRating ?? 0).toFixed(1)),
        reviewCount: Number(s.reviewCount ?? 0),
      },
    ])
  );

  return placeRows.map((p) => {
    const kd = kosMap.get(p.id);
    const fd = foodMap.get(p.id);
    const stat = statsMap.get(p.id) ?? { avgRating: 0, reviewCount: 0 };

    return {
      id: p.id,
      type: p.type as PlaceType,
      name: p.name,
      address: p.address,
      area: p.area,
      description: p.description,
      lat: p.lat,
      lng: p.lng,
      priceMin: p.priceMin,
      priceMax: p.priceMax,
      contactWa: p.contactWa,
      status: p.status as PlaceStatus,
      rejectionReason: p.rejectionReason,
      createdByUid: p.createdByUid,
      lastVerifiedAt: p.lastVerifiedAt.toISOString(),
      createdAt: p.createdAt.toISOString(),
      kosDetail: kd
        ? {
            gender: kd.gender as KosGender,
            facilities: kd.facilities ?? [],
            roomsAvailable: kd.roomsAvailable,
          }
        : null,
      foodDetail: fd
        ? {
            category: fd.category as FoodCategory,
            isHalal: fd.isHalal,
            openHours: fd.openHours,
            signatureMenu: fd.signatureMenu,
          }
        : null,
      photos: photosMap.get(p.id) ?? [],
      avgRating: stat.avgRating,
      reviewCount: stat.reviewCount,
    };
  });
}

export async function listApprovedPlaces(): Promise<PlaceSummary[]> {
  try {
    const rows = await db
      .select()
      .from(places)
      .where(eq(places.status, 'approved'))
      .orderBy(desc(places.createdAt));
    return await hydratePlaces(rows);
  } catch (error) {
    console.error('listApprovedPlaces failed:', error);
    throw new Error('Gagal memuat daftar tempat.', { cause: error });
  }
}

export async function listUserSubmissions(userUid: string): Promise<PlaceSummary[]> {
  try {
    const rows = await db
      .select()
      .from(places)
      .where(eq(places.createdByUid, userUid))
      .orderBy(desc(places.createdAt));
    return await hydratePlaces(rows);
  } catch (error) {
    console.error('listUserSubmissions failed:', error);
    throw new Error('Gagal memuat kiriman Anda.', { cause: error });
  }
}

export async function countUserSubmissionsToday(userUid: string): Promise<number> {
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(places)
      .where(and(eq(places.createdByUid, userUid), gte(places.createdAt, since)));
    return rows[0]?.count ?? 0;
  } catch (error) {
    console.error('countUserSubmissionsToday failed:', error);
    throw new Error('Gagal mengecek batas kiriman harian.', { cause: error });
  }
}

export async function getPlaceDetailById(
  placeId: string,
  requesterUid?: string,
  isAdmin = false
): Promise<PlaceDetail | null> {
  try {
    const rows = await db.select().from(places).where(eq(places.id, placeId)).limit(1);
    const placeRow = rows[0];
    if (!placeRow) return null;

    if (
      placeRow.status !== 'approved' &&
      !isAdmin &&
      placeRow.createdByUid !== requesterUid
    ) {
      return null;
    }

    const [hydrated] = await hydratePlaces([placeRow]);
    const reviewRows = await db
      .select()
      .from(reviews)
      .where(eq(reviews.placeId, placeId))
      .orderBy(desc(reviews.createdAt));

    return {
      ...hydrated,
      reviews: reviewRows.map((r) => ({
        id: r.id,
        placeId: r.placeId,
        userUid: r.userUid,
        authorName: r.authorName,
        isVerifiedStudent: r.isVerifiedStudent,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error('getPlaceDetailById failed:', error);
    throw new Error('Gagal memuat detail tempat.', { cause: error });
  }
}

export interface CreatePlaceInput {
  type: PlaceType;
  name: string;
  address: string;
  area: string;
  description: string;
  lat: number;
  lng: number;
  priceMin: number;
  priceMax: number;
  contactWa: string | null;
  createdByUid: string;
  status: PlaceStatus;
  photos: string[];
  kosDetail?: {
    gender: KosGender;
    facilities: string[];
    roomsAvailable: number;
  };
  foodDetail?: {
    category: FoodCategory;
    isHalal: boolean;
    openHours: string;
    signatureMenu: string;
  };
}

export async function createPlaceSubmission(
  input: CreatePlaceInput
): Promise<PlaceSummary> {
  try {
    const [inserted] = await db
      .insert(places)
      .values({
        type: input.type,
        name: input.name,
        address: input.address,
        area: input.area,
        description: input.description,
        lat: input.lat,
        lng: input.lng,
        priceMin: input.priceMin,
        priceMax: input.priceMax,
        contactWa: input.contactWa,
        status: input.status,
        createdByUid: input.createdByUid,
        lastVerifiedAt: new Date(),
      })
      .returning();

    if (input.type === 'kos' && input.kosDetail) {
      await db.insert(kosDetails).values({
        placeId: inserted.id,
        gender: input.kosDetail.gender,
        facilities: input.kosDetail.facilities,
        roomsAvailable: input.kosDetail.roomsAvailable,
      });
    } else if (input.type === 'food' && input.foodDetail) {
      await db.insert(foodDetails).values({
        placeId: inserted.id,
        category: input.foodDetail.category,
        isHalal: input.foodDetail.isHalal,
        openHours: input.foodDetail.openHours,
        signatureMenu: input.foodDetail.signatureMenu,
      });
    }

    if (input.photos.length > 0) {
      await db.insert(placePhotos).values(
        input.photos.slice(0, 5).map((url, idx) => ({
          placeId: inserted.id,
          url,
          sortOrder: idx,
        }))
      );
    }

    const [hydrated] = await hydratePlaces([inserted]);
    return hydrated;
  } catch (error) {
    console.error('createPlaceSubmission failed:', error);
    throw new Error('Gagal menyimpan kiriman tempat baru.', { cause: error });
  }
}

export async function upsertPlaceReview(params: {
  placeId: string;
  userUid: string;
  authorName: string;
  isVerifiedStudent: boolean;
  rating: number;
  comment: string;
}) {
  try {
    const [saved] = await db
      .insert(reviews)
      .values({
        placeId: params.placeId,
        userUid: params.userUid,
        authorName: params.authorName,
        isVerifiedStudent: params.isVerifiedStudent,
        rating: params.rating,
        comment: params.comment,
      })
      .onConflictDoUpdate({
        target: [reviews.placeId, reviews.userUid],
        set: {
          rating: params.rating,
          comment: params.comment,
          authorName: params.authorName,
          isVerifiedStudent: params.isVerifiedStudent,
          createdAt: new Date(),
        },
      })
      .returning();

    return {
      id: saved.id,
      placeId: saved.placeId,
      userUid: saved.userUid,
      authorName: saved.authorName,
      isVerifiedStudent: saved.isVerifiedStudent,
      rating: saved.rating,
      comment: saved.comment,
      createdAt: saved.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('upsertPlaceReview failed:', error);
    throw new Error('Gagal menyimpan ulasan Anda.', { cause: error });
  }
}

export async function createPlaceReport(params: {
  placeId: string;
  reporterUid: string | null;
  reporterName: string;
  reason: string;
  details: string;
}) {
  try {
    const [saved] = await db
      .insert(reports)
      .values({
        placeId: params.placeId,
        reporterUid: params.reporterUid,
        reporterName: params.reporterName,
        reason: params.reason,
        details: params.details,
      })
      .returning();
    return saved;
  } catch (error) {
    console.error('createPlaceReport failed:', error);
    throw new Error('Gagal mengirim laporan.', { cause: error });
  }
}

export async function createEditSuggestion(params: {
  placeId: string;
  userUid: string | null;
  authorName: string;
  proposedPriceMin: number | null;
  proposedPriceMax: number | null;
  proposedContactWa: string | null;
  proposedNote: string;
}) {
  try {
    const [saved] = await db
      .insert(editSuggestions)
      .values({
        placeId: params.placeId,
        userUid: params.userUid,
        authorName: params.authorName,
        proposedPriceMin: params.proposedPriceMin,
        proposedPriceMax: params.proposedPriceMax,
        proposedContactWa: params.proposedContactWa,
        proposedNote: params.proposedNote,
      })
      .returning();
    return saved;
  } catch (error) {
    console.error('createEditSuggestion failed:', error);
    throw new Error('Gagal mengirim usulan perubahan.', { cause: error });
  }
}

export async function getAdminQueue(): Promise<AdminQueueResponse> {
  try {
    const [allPlaceRows, reportRows, editRows, reviewTotalRows, contributorRows] =
      await Promise.all([
        db.select().from(places).orderBy(desc(places.createdAt)),
        db
          .select({
            id: reports.id,
            placeId: reports.placeId,
            placeName: places.name,
            placeType: places.type,
            reporterName: reports.reporterName,
            reason: reports.reason,
            details: reports.details,
            resolved: reports.resolved,
            createdAt: reports.createdAt,
          })
          .from(reports)
          .innerJoin(places, eq(reports.placeId, places.id))
          .orderBy(reports.resolved, desc(reports.createdAt)),
        db
          .select({
            id: editSuggestions.id,
            placeId: editSuggestions.placeId,
            placeName: places.name,
            placeType: places.type,
            authorName: editSuggestions.authorName,
            proposedPriceMin: editSuggestions.proposedPriceMin,
            proposedPriceMax: editSuggestions.proposedPriceMax,
            proposedContactWa: editSuggestions.proposedContactWa,
            proposedNote: editSuggestions.proposedNote,
            status: editSuggestions.status,
            createdAt: editSuggestions.createdAt,
          })
          .from(editSuggestions)
          .innerJoin(places, eq(editSuggestions.placeId, places.id))
          .orderBy(desc(editSuggestions.createdAt)),
        db.select({ count: sql<number>`count(*)::int` }).from(reviews),
        db
          .select({
            count: sql<number>`count(distinct ${places.createdByUid})::int`,
          })
          .from(places),
      ]);

    const allPlaces = await hydratePlaces(allPlaceRows);
    const pendingPlaces = allPlaces.filter((p) => p.status === 'pending');
    const approvedPlaces = allPlaces.filter((p) => p.status === 'approved');
    const rejectedCount = allPlaces.filter((p) => p.status === 'rejected').length;

    const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const stalePlacesCount = approvedPlaces.filter(
      (p) => nowMs - new Date(p.lastVerifiedAt).getTime() > ninetyDaysMs
    ).length;

    const formattedReports: AdminReportItem[] = reportRows.map((r) => ({
      id: r.id,
      placeId: r.placeId,
      placeName: r.placeName,
      placeType: r.placeType as PlaceType,
      reporterName: r.reporterName,
      reason: r.reason,
      details: r.details,
      resolved: r.resolved,
      createdAt: r.createdAt.toISOString(),
    }));

    const formattedEdits: AdminEditSuggestionItem[] = editRows.map((e) => ({
      id: e.id,
      placeId: e.placeId,
      placeName: e.placeName,
      placeType: e.placeType as PlaceType,
      authorName: e.authorName,
      proposedPriceMin: e.proposedPriceMin,
      proposedPriceMax: e.proposedPriceMax,
      proposedContactWa: e.proposedContactWa,
      proposedNote: e.proposedNote,
      status: e.status as 'pending' | 'applied' | 'rejected',
      createdAt: e.createdAt.toISOString(),
    }));

    return {
      pendingPlaces,
      allPlaces,
      approvedCount: approvedPlaces.length,
      rejectedCount,
      stalePlacesCount,
      totalReviewsCount: reviewTotalRows[0]?.count ?? 0,
      totalContributorsCount: contributorRows[0]?.count ?? 0,
      reports: formattedReports,
      editSuggestions: formattedEdits,
    };
  } catch (error) {
    console.error('getAdminQueue failed:', error);
    throw new Error('Gagal memuat antrean moderasi.', { cause: error });
  }
}

export async function moderatePlace(params: {
  placeId: string;
  status?: PlaceStatus;
  rejectionReason?: string | null;
  name?: string;
  address?: string;
  priceMin?: number;
  priceMax?: number;
  contactWa?: string | null;
  verifyNow?: boolean;
}) {
  try {
    const updatePayload: Partial<typeof places.$inferInsert> = {};
    if (params.status) updatePayload.status = params.status;
    if (params.rejectionReason !== undefined) {
      updatePayload.rejectionReason = params.rejectionReason;
    }
    if (params.name !== undefined) updatePayload.name = params.name;
    if (params.address !== undefined) updatePayload.address = params.address;
    if (params.priceMin !== undefined) updatePayload.priceMin = params.priceMin;
    if (params.priceMax !== undefined) updatePayload.priceMax = params.priceMax;
    if (params.contactWa !== undefined) updatePayload.contactWa = params.contactWa;
    if (params.verifyNow || params.status === 'approved') {
      updatePayload.lastVerifiedAt = new Date();
    }

    const [updated] = await db
      .update(places)
      .set(updatePayload)
      .where(eq(places.id, params.placeId))
      .returning();

    if (!updated) return null;
    const [hydrated] = await hydratePlaces([updated]);
    return hydrated;
  } catch (error) {
    console.error('moderatePlace failed:', error);
    throw new Error('Gagal memperbarui status tempat.', { cause: error });
  }
}

export async function deletePlaceById(placeId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(places)
      .where(eq(places.id, placeId))
      .returning({ id: places.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('deletePlaceById failed:', error);
    throw new Error('Gagal menghapus listing.', { cause: error });
  }
}

export async function resolveReport(reportId: string, resolved: boolean) {
  try {
    const [updated] = await db
      .update(reports)
      .set({ resolved })
      .where(eq(reports.id, reportId))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('resolveReport failed:', error);
    throw new Error('Gagal memperbarui status laporan.', { cause: error });
  }
}

export async function handleEditSuggestion(
  editId: string,
  action: 'apply' | 'reject'
) {
  try {
    const rows = await db
      .select()
      .from(editSuggestions)
      .where(eq(editSuggestions.id, editId))
      .limit(1);
    const suggestion = rows[0];
    if (!suggestion) return null;

    if (action === 'apply') {
      const placePatch: Partial<typeof places.$inferInsert> = {
        lastVerifiedAt: new Date(),
      };
      if (suggestion.proposedPriceMin !== null) {
        placePatch.priceMin = suggestion.proposedPriceMin;
      }
      if (suggestion.proposedPriceMax !== null) {
        placePatch.priceMax = suggestion.proposedPriceMax;
      }
      if (suggestion.proposedContactWa !== null) {
        placePatch.contactWa = suggestion.proposedContactWa;
      }
      await db
        .update(places)
        .set(placePatch)
        .where(eq(places.id, suggestion.placeId));
    }

    const [updated] = await db
      .update(editSuggestions)
      .set({ status: action === 'apply' ? 'applied' : 'rejected' })
      .where(eq(editSuggestions.id, editId))
      .returning();

    return updated;
  } catch (error) {
    console.error('handleEditSuggestion failed:', error);
    throw new Error('Gagal memproses usulan perubahan.', { cause: error });
  }
}

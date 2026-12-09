import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  isVerifiedStudent: boolean('is_verified_student').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const campuses = pgTable('campuses', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  area: text('area').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
});

export const places = pgTable(
  'places',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: text('type').notNull(), // 'kos' | 'food'
    name: text('name').notNull(),
    address: text('address').notNull(),
    area: text('area').notNull(),
    description: text('description').notNull().default(''),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    priceMin: integer('price_min').notNull(),
    priceMax: integer('price_max').notNull(),
    contactWa: text('contact_wa'),
    status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    rejectionReason: text('rejection_reason'),
    createdByUid: text('created_by_uid').references(() => users.uid, {
      onDelete: 'set null',
    }),
    lastVerifiedAt: timestamp('last_verified_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('places_lat_lng_idx').on(table.lat, table.lng),
    index('places_status_type_idx').on(table.status, table.type),
  ]
);

export const kosDetails = pgTable('kos_details', {
  placeId: uuid('place_id')
    .primaryKey()
    .references(() => places.id, { onDelete: 'cascade' }),
  gender: text('gender').notNull(), // 'putra' | 'putri' | 'campur'
  facilities: text('facilities').array().notNull(),
  roomsAvailable: integer('rooms_available').notNull().default(1),
});

export const foodDetails = pgTable('food_details', {
  placeId: uuid('place_id')
    .primaryKey()
    .references(() => places.id, { onDelete: 'cascade' }),
  category: text('category').notNull(), // 'nasi' | 'mie' | 'penyetan' | 'soto_rawon' | 'kopi_warkop' | 'warteg'
  isHalal: boolean('is_halal').notNull().default(true),
  openHours: text('open_hours').notNull().default('08:00 - 21:00'),
  signatureMenu: text('signature_menu').notNull().default(''),
});

export const placePhotos = pgTable('place_photos', {
  id: uuid('id').defaultRandom().primaryKey(),
  placeId: uuid('place_id')
    .notNull()
    .references(() => places.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    placeId: uuid('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    authorName: text('author_name').notNull(),
    isVerifiedStudent: boolean('is_verified_student').notNull().default(false),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('reviews_place_user_unique').on(table.placeId, table.userUid),
  ]
);

export const reports = pgTable('reports', {
  id: uuid('id').defaultRandom().primaryKey(),
  placeId: uuid('place_id')
    .notNull()
    .references(() => places.id, { onDelete: 'cascade' }),
  reporterUid: text('reporter_uid').references(() => users.uid, {
    onDelete: 'set null',
  }),
  reporterName: text('reporter_name').notNull().default('Mahasiswa'),
  reason: text('reason').notNull(),
  details: text('details').notNull().default(''),
  resolved: boolean('resolved').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const editSuggestions = pgTable('edit_suggestions', {
  id: uuid('id').defaultRandom().primaryKey(),
  placeId: uuid('place_id')
    .notNull()
    .references(() => places.id, { onDelete: 'cascade' }),
  userUid: text('user_uid').references(() => users.uid, {
    onDelete: 'set null',
  }),
  authorName: text('author_name').notNull().default('Kontributor'),
  proposedPriceMin: integer('proposed_price_min'),
  proposedPriceMax: integer('proposed_price_max'),
  proposedContactWa: text('proposed_contact_wa'),
  proposedNote: text('proposed_note').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'applied' | 'rejected'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Drizzle Relations
export const placesRelations = relations(places, ({ one, many }) => ({
  kosDetail: one(kosDetails, {
    fields: [places.id],
    references: [kosDetails.placeId],
  }),
  foodDetail: one(foodDetails, {
    fields: [places.id],
    references: [foodDetails.placeId],
  }),
  photos: many(placePhotos),
  reviews: many(reviews),
  reports: many(reports),
  editSuggestions: many(editSuggestions),
}));

export const placePhotosRelations = relations(placePhotos, ({ one }) => ({
  place: one(places, {
    fields: [placePhotos.placeId],
    references: [places.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  place: one(places, {
    fields: [reviews.placeId],
    references: [places.id],
  }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  place: one(places, {
    fields: [reports.placeId],
    references: [places.id],
  }),
}));

export const editSuggestionsRelations = relations(editSuggestions, ({ one }) => ({
  place: one(places, {
    fields: [editSuggestions.placeId],
    references: [places.id],
  }),
}));

import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  boolean,
  integer,
  timestamp,
  real,
  decimal,
  jsonb,
  uuid,
  bigint,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table with Stripe subscription fields
export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  name: text("name"),
  password: text("password"),
  isAdmin: boolean("is_admin").default(false),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionStatus: text("subscription_status").default("inactive"), // active, inactive, canceled, past_due
  subscriptionPriceId: text("subscription_price_id"),
  subscriptionCurrentPeriodEnd: timestamp("subscription_current_period_end"),
  position: text("position"),
  gpa: decimal("gpa", { precision: 3, scale: 2 }),
  eligibilityYears: integer("eligibility_years"),
  levelOfPlay: text("level_of_play"),
  stats: jsonb("stats"),
  twitterHandle: text("twitter_handle"),
  phone: text("phone"),
  highlightsUrl: text("highlights_url"),
  profileCompleted: boolean("profile_completed").default(false),
  gmailAccessToken: text("gmail_access_token"),
  gmailRefreshToken: text("gmail_refresh_token"),
  gmailTokenExpiry: bigint("gmail_token_expiry", { mode: "number" }),
  gmailConnected: boolean("gmail_connected").default(false),
  gmailEmail: text("gmail_email"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const coaches = pgTable("coaches", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  schoolName: text("school_name"),
  positionTitle: text("position_title"),
  yearsExperience: text("years_experience"),
  sport: text("sport"),
  divisionLevel: text("division_level"),
  state: text("state"),
  bio: text("bio"),
  isVerified: boolean("is_verified").default(false),
  socialMedia: text("social_media"),
  twitter: text("twitter"),
  userId: varchar("user_id"),
  isGM: boolean("is_gm").default(false),
  gmVerified: boolean("gm_verified").default(false),
  gmPriority: integer("gm_priority").default(0),
  gmNotes: text("gm_notes"),
  featuredContact: boolean("featured_contact").default(false),
  verificationStatus: text("verification_status").default("unverified"), // verified, unverified, movement_detected
  lastVerifiedAt: timestamp("last_verified_at"),
  previousSchools: jsonb("previous_schools").default([]),
  moveHistory: jsonb("move_history").default([]),
  isFlaggedDuplicate: boolean("is_flagged_duplicate").default(false),
  isArchived: boolean("is_archived").default(false),
  archivedAt: timestamp("archived_at"),
  conference: text("conference"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCoachSchema = createInsertSchema(coaches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCoach = z.infer<typeof insertCoachSchema>;
export type Coach = typeof coaches.$inferSelect;

// Coach interactions table for CRM tracking
export const coachInteractions = pgTable("coach_interactions", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  userId: varchar("user_id").notNull(),
  actionType: text("action_type").notNull(), // email, tweet, text, note, call
  interactionType: text("interaction_type"), // phone_call, text_message, email, twitter_dm, twitter_mention, in_person, linkedin
  direction: text("direction").default("outbound"), // outbound, inbound
  status: text("status").default("completed"), // completed, no_answer, left_voicemail, scheduled, follow_up_needed
  coachReaction: text("coach_reaction"), // positive, neutral, negative, interested, not_interested, requested_info, will_call_back
  notes: text("notes"),
  followUpDate: timestamp("follow_up_date"),
  duration: integer("duration"), // call duration in minutes
  contactedAt: timestamp("contacted_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCoachInteractionSchema = createInsertSchema(coachInteractions).omit({
  id: true,
  createdAt: true,
});

export type InsertCoachInteraction = z.infer<typeof insertCoachInteractionSchema>;
export type CoachInteraction = typeof coachInteractions.$inferSelect;

// Starred/favorite coaches per user
export const starredCoaches = pgTable("starred_coaches", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  userId: varchar("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStarredCoachSchema = createInsertSchema(starredCoaches).omit({
  id: true,
  createdAt: true,
});

export type InsertStarredCoach = z.infer<typeof insertStarredCoachSchema>;
export type StarredCoach = typeof starredCoaches.$inferSelect;

// Coach tasks/reminders table
export const coachTasks = pgTable("coach_tasks", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  userId: varchar("user_id").notNull(),
  taskText: text("task_text").notNull(),
  reminderDate: timestamp("reminder_date").notNull(),
  completed: boolean("completed").default(false),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCoachTaskSchema = createInsertSchema(coachTasks).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});

export type InsertCoachTask = z.infer<typeof insertCoachTaskSchema>;
export type CoachTask = typeof coachTasks.$inferSelect;

// Pending coach updates for movement detection
export const pendingCoachUpdates = pgTable("pending_coach_updates", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  detectedSchool: text("detected_school"),
  detectedPosition: text("detected_position"),
  previousSchool: text("previous_school"),
  previousPosition: text("previous_position"),
  source: text("source").notNull(), // twitter_bio, twitter_tweet, google_news
  sourceUrl: text("source_url"),
  sourceText: text("source_text"), // The actual text that triggered detection
  confidenceScore: real("confidence_score").default(0.5),
  status: text("status").default("pending"), // pending, approved, dismissed
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  detectedAt: timestamp("detected_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPendingCoachUpdateSchema = createInsertSchema(pendingCoachUpdates).omit({
  id: true,
  createdAt: true,
  detectedAt: true,
  reviewedAt: true,
});

export type InsertPendingCoachUpdate = z.infer<typeof insertPendingCoachUpdateSchema>;
export type PendingCoachUpdate = typeof pendingCoachUpdates.$inferSelect;

// Pending field updates for smart merge conflicts during sync/import
export const pendingFieldUpdates = pgTable("pending_field_updates", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  fieldName: text("field_name").notNull(), // phone, email, twitter, position, etc.
  currentValue: text("current_value"),
  incomingValue: text("incoming_value"),
  source: text("source").notNull(), // green_book, manual_import, twitter_api
  status: text("status").default("pending"), // pending, approved, rejected
  resolvedBy: varchar("resolved_by"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPendingFieldUpdateSchema = createInsertSchema(pendingFieldUpdates).omit({
  id: true,
  createdAt: true,
  resolvedAt: true,
});

export type InsertPendingFieldUpdate = z.infer<typeof insertPendingFieldUpdateSchema>;
export type PendingFieldUpdate = typeof pendingFieldUpdates.$inferSelect;

// Admin board coaches - admin's personal outreach tracking
export const adminBoardCoaches = pgTable("admin_board_coaches", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  status: text("status").default("to_contact"), // to_contact, to_call, to_email, to_text, to_tweet, contacted, follow_up, no_response, connected
  priority: text("priority").default("medium"), // high, medium, low
  notes: text("notes"),
  addedAt: timestamp("added_at").defaultNow(),
  lastContactAt: timestamp("last_contact_at"),
  nextFollowupAt: timestamp("next_followup_at"),
  followupNote: text("followup_note"),
});

export const insertAdminBoardCoachSchema = createInsertSchema(adminBoardCoaches).omit({
  id: true,
  addedAt: true,
});

export type InsertAdminBoardCoach = z.infer<typeof insertAdminBoardCoachSchema>;
export type AdminBoardCoach = typeof adminBoardCoaches.$inferSelect;

// Admin coach-user links - connecting athletes to coaches
export const adminCoachUserLinks = pgTable("admin_coach_user_links", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  userId: varchar("user_id").notNull(),
  linkedBy: text("linked_by").default("admin"), // admin, user_saved
  notes: text("notes"),
  linkedAt: timestamp("linked_at").defaultNow(),
});

export const insertAdminCoachUserLinkSchema = createInsertSchema(adminCoachUserLinks).omit({
  id: true,
  linkedAt: true,
});

export type InsertAdminCoachUserLink = z.infer<typeof insertAdminCoachUserLinkSchema>;
export type AdminCoachUserLink = typeof adminCoachUserLinks.$inferSelect;

// Admin contact logs - tracking outreach activities
export const adminContactLogs = pgTable("admin_contact_logs", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  contactType: text("contact_type").notNull(), // call, email, text, tweet
  result: text("result"), // answered, voicemail, no_answer, busy, sent, delivered
  notes: text("notes"),
  followupDate: timestamp("followup_date"),
  contactedAt: timestamp("contacted_at").defaultNow(),
});

export const insertAdminContactLogSchema = createInsertSchema(adminContactLogs).omit({
  id: true,
  contactedAt: true,
});

export type InsertAdminContactLog = z.infer<typeof insertAdminContactLogSchema>;
export type AdminContactLog = typeof adminContactLogs.$inferSelect;

// GM Discovery table for tracking discovered GMs pending review
export const gmDiscovery = pgTable("gm_discovery", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id"),
  schoolName: text("school_name").notNull(),
  gmName: text("gm_name"),
  gmTitle: text("gm_title"),
  gmEmail: text("gm_email"),
  gmTwitter: text("gm_twitter"),
  gmPhone: text("gm_phone"),
  discoverySource: text("discovery_source"),
  tweetUrl: text("tweet_url"),
  confidence: real("confidence"),
  status: text("status").default("pending"),
  verifiedBy: text("verified_by"),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertGMDiscoverySchema = createInsertSchema(gmDiscovery).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertGMDiscovery = z.infer<typeof insertGMDiscoverySchema>;
export type GMDiscovery = typeof gmDiscovery.$inferSelect;

// Schema for coaching changes (portal windows)
export const coachingChanges = pgTable("coaching_changes", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  school: text("school").notNull(),
  fireDate: timestamp("fire_date").notNull(),
  windowEndDate: timestamp("window_end_date").notNull(),
  status: text("status").default("Active"), // Active, Closed
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCoachingChangeSchema = createInsertSchema(
  coachingChanges,
).omit({
  id: true,
  createdAt: true,
});

export type InsertCoachingChange = z.infer<typeof insertCoachingChangeSchema>;
export type CoachingChange = typeof coachingChanges.$inferSelect;

// Schema for roster opportunities
export const rosterOpportunities = pgTable("roster_opportunities", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  school: text("school").notNull(),
  position: text("position").notNull(),
  count: integer("count").default(1),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertRosterOpportunitySchema = createInsertSchema(
  rosterOpportunities,
).omit({
  id: true,
  createdAt: true,
});

export type InsertRosterOpportunity = z.infer<
  typeof insertRosterOpportunitySchema
>;
export type RosterOpportunity = typeof rosterOpportunities.$inferSelect;

// Messages table for admin to user communication
export const messages = pgTable("messages", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  from: text("from").notNull(), // admin email
  to: text("to"), // user email or "all"
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
  read: boolean("read").default(false),
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  sentAt: true,
});
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// Saved coaches table for users to save coaches they're interested in
export const savedCoaches = pgTable("saved_coaches", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  coachId: uuid("coach_id").notNull(),
  priority: text("priority").default("target"), // target, backup, dream
  status: text("status").default("researching"), // researching, contacted, responded, interviewing
  notes: text("notes"),
  positionOrder: integer("position_order").default(0),
  contactedAt: timestamp("contacted_at", { withTimezone: true }),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const insertSavedCoachSchema = createInsertSchema(savedCoaches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSavedCoach = z.infer<typeof insertSavedCoachSchema>;
export type SavedCoach = typeof savedCoaches.$inferSelect;

// Sync logs table for tracking coach data syncs
export const syncLogs = pgTable("sync_logs", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  syncedBy: varchar("synced_by"),
  addedCount: integer("added_count").default(0),
  updatedCount: integer("updated_count").default(0),
  unchangedCount: integer("unchanged_count").default(0),
  source: text("source").default("manual"),
  syncedAt: timestamp("synced_at").defaultNow(),
});

export const insertSyncLogSchema = createInsertSchema(syncLogs).omit({
  id: true,
  syncedAt: true,
});
export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;
export type SyncLog = typeof syncLogs.$inferSelect;

// Opportunity alerts table for recruiting opportunities
export const opportunityAlerts = pgTable("opportunity_alerts", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  alertType: text("alert_type").notNull(), // new_head_coach, new_coordinator, new_position_coach, staff_opening, roster_need, portal_window
  priority: text("priority").default("open"), // hot, new, open
  schoolName: text("school_name"),
  headline: text("headline").notNull(),
  description: text("description"),
  whyItMatters: text("why_it_matters"),
  actionToTake: text("action_to_take"),
  positionsAffected: text("positions_affected").array(),
  coachName: text("coach_name"),
  sourceUrl: text("source_url"),
  isFeatured: boolean("is_featured").default(false),
  isActive: boolean("is_active").default(true),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOpportunityAlertSchema = createInsertSchema(opportunityAlerts).omit({
  id: true,
  createdAt: true,
});
export type InsertOpportunityAlert = z.infer<typeof insertOpportunityAlertSchema>;
export type OpportunityAlert = typeof opportunityAlerts.$inferSelect;

// Dashboard layouts table for storing user widget preferences
export const dashboardLayouts = pgTable("dashboard_layouts", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  widgetOrder: text("widget_order").array().notNull(),
  hiddenWidgets: text("hidden_widgets").array(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertDashboardLayoutSchema = createInsertSchema(dashboardLayouts).omit({
  id: true,
  updatedAt: true,
});
export type InsertDashboardLayout = z.infer<typeof insertDashboardLayoutSchema>;
export type DashboardLayout = typeof dashboardLayouts.$inferSelect;

// Schools table for Green Book data
export const schools = pgTable("schools", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  greenBookId: text("green_book_id"),
  greenBookUrl: text("green_book_url"),
  conference: text("conference"),
  division: text("division"),
  state: text("state"),
  isActive: boolean("is_active").default(true),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  nickname: text("nickname"),
  levelOfPlay: text("level_of_play"),
  colors: text("colors"),
  address: text("address"),
  website: text("website"),
  facebook: text("facebook"),
  twitter: text("twitter"),
  instagram: text("instagram"),
  gameDayPhone: text("game_day_phone"),
  officePhone: text("office_phone"),
  stadiumName: text("stadium_name"),
  fieldSurface: text("field_surface"),
  capacity: text("capacity"),
  logoUrl: text("logo_url"),
});

export const insertSchoolSchema = createInsertSchema(schools).omit({
  id: true,
  createdAt: true,
});
export type InsertSchool = z.infer<typeof insertSchoolSchema>;
export type School = typeof schools.$inferSelect;

// Staff contacts table for Green Book imported data
export const staffContacts = pgTable("staff_contacts", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id"),
  schoolName: text("school_name").notNull(),
  title: text("title"),
  name: text("name").notNull(),
  assignments: text("assignments"),
  email: text("email"),
  phone: text("phone"),
  cell: text("cell"),
  twitter: text("twitter"),
  source: text("source").default("manual"),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertStaffContactSchema = createInsertSchema(staffContacts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertStaffContact = z.infer<typeof insertStaffContactSchema>;
export type StaffContact = typeof staffContacts.$inferSelect;

// Coach movements table for tracking the "coaching carousel"
export const coachMovements = pgTable("coach_movements", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id"),
  coachName: text("coach_name").notNull(),
  fromSchool: text("from_school"),
  toSchool: text("to_school"),
  fromPosition: text("from_position"),
  toPosition: text("to_position"),
  movementType: text("movement_type").default("transfer"),
  movementDate: timestamp("movement_date").defaultNow(),
  source: text("source"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCoachMovementSchema = createInsertSchema(coachMovements).omit({
  id: true,
  createdAt: true,
});
export type InsertCoachMovement = z.infer<typeof insertCoachMovementSchema>;
export type CoachMovement = typeof coachMovements.$inferSelect;

// User notifications table (userId null = admin notification)
export const userNotifications = pgTable("user_notifications", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message"),
  link: varchar("link", { length: 500 }),
  relatedCoachId: varchar("related_coach_id"),
  relatedMovementId: varchar("related_movement_id"),
  metadata: jsonb("metadata"),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserNotificationSchema = createInsertSchema(userNotifications).omit({
  id: true,
  createdAt: true,
});
export type InsertUserNotification = z.infer<typeof insertUserNotificationSchema>;
export type UserNotification = typeof userNotifications.$inferSelect;

// Twitter monitored accounts
export const twitterMonitoredAccounts = pgTable("twitter_monitored_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  displayName: text("display_name"),
  accountType: text("account_type").default("portal_news"),
  isActive: boolean("is_active").default(true),
  lastTweetId: text("last_tweet_id"),
  tweetCount: integer("tweet_count").default(0),
  lastFetchedAt: timestamp("last_fetched_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTwitterMonitoredAccountSchema = createInsertSchema(twitterMonitoredAccounts).omit({
  id: true,
  createdAt: true,
});
export type InsertTwitterMonitoredAccount = z.infer<typeof insertTwitterMonitoredAccountSchema>;
export type TwitterMonitoredAccount = typeof twitterMonitoredAccounts.$inferSelect;

// Portal entries for player transfers
export const portalEntries = pgTable("portal_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playerName: text("player_name").notNull(),
  position: text("position"),
  fromSchool: text("from_school").notNull(),
  toSchool: text("to_school"),
  entryDate: timestamp("entry_date").defaultNow(),
  status: text("status").default("entered"),
  sourceTweetId: varchar("source_tweet_id"),
  sourceIntelId: varchar("source_intel_id"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPortalEntrySchema = createInsertSchema(portalEntries).omit({
  id: true,
  createdAt: true,
});
export type InsertPortalEntry = z.infer<typeof insertPortalEntrySchema>;
export type PortalEntry = typeof portalEntries.$inferSelect;

// Raw tweets from Twitter API
export const twitterRawTweets = pgTable("twitter_raw_tweets", {
  id: varchar("id").primaryKey(),
  authorUsername: text("author_username").notNull(),
  content: text("content").notNull(),
  tweetUrl: text("tweet_url"),
  postedAt: timestamp("posted_at"),
  fetchedAt: timestamp("fetched_at").defaultNow(),
  isProcessed: boolean("is_processed").default(false),
  isRelevant: boolean("is_relevant"),
  processingNotes: text("processing_notes"),
});

export type TwitterRawTweet = typeof twitterRawTweets.$inferSelect;

// AI-extracted intel
export const intelExtractions = pgTable("intel_extractions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceTweetId: varchar("source_tweet_id"),
  extractionType: text("extraction_type").notNull(),
  coachName: text("coach_name"),
  playerName: text("player_name"),
  fromSchool: text("from_school"),
  toSchool: text("to_school"),
  position: text("position"),
  confidenceScore: real("confidence_score"),
  rawAiResponse: text("raw_ai_response"),
  status: text("status").default("pending"),
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertIntelExtractionSchema = createInsertSchema(intelExtractions).omit({
  id: true,
  createdAt: true,
});
export type InsertIntelExtraction = z.infer<typeof insertIntelExtractionSchema>;
export type IntelExtraction = typeof intelExtractions.$inferSelect;

// Coaching News for public news feed
export const coachingNews = pgTable("coaching_news", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()::text`),
  headline: text("headline").notNull(),
  summary: text("summary"),
  content: text("content"),
  newsType: varchar("news_type", { length: 50 }).default('general'),
  division: varchar("division", { length: 20 }).default('FBS'),
  source: text("source"),
  sourceTweetId: varchar("source_tweet_id"),
  sourceUrl: text("source_url"),
  imageUrl: text("image_url"),
  relatedCoachId: varchar("related_coach_id"),
  relatedSchool: varchar("related_school"),
  fromSchool: varchar("from_school"),
  toSchool: varchar("to_school"),
  position: varchar("position"),
  confidenceScore: real("confidence_score"),
  isVerified: boolean("is_verified").default(false),
  isPublished: boolean("is_published").default(true),
  publishedAt: timestamp("published_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCoachingNewsSchema = createInsertSchema(coachingNews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertCoachingNews = z.infer<typeof insertCoachingNewsSchema>;
export type CoachingNews = typeof coachingNews.$inferSelect;

// Coach Twitter Activity (for recruiting signal detection)
export const coachTwitterActivity = pgTable("coach_twitter_activity", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  coachId: integer("coach_id"),
  coachName: text("coach_name"),
  coachTwitter: text("coach_twitter"),
  school: text("school"),
  activityType: text("activity_type"),
  targetHandle: text("target_handle"),
  targetName: text("target_name"),
  tweetId: text("tweet_id"),
  tweetText: text("tweet_text"),
  activityDate: timestamp("activity_date"),
  isRecruitingSignal: boolean("is_recruiting_signal").default(false),
  signalStrength: integer("signal_strength").default(0),
  metadata: jsonb("metadata"),
  scrapedAt: timestamp("scraped_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type CoachTwitterActivity = typeof coachTwitterActivity.$inferSelect;

// AI Agent action logs
export const aiAgentLogs = pgTable("ai_agent_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()::text`),
  actionType: varchar("action_type", { length: 50 }).notNull(),
  description: text("description"),
  intelId: varchar("intel_id"),
  coachId: varchar("coach_id"),
  newsId: varchar("news_id"),
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }),
  autoApproved: boolean("auto_approved").default(false),
  details: jsonb("details"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAIAgentLogSchema = createInsertSchema(aiAgentLogs).omit({
  id: true,
  createdAt: true,
});
export type InsertAIAgentLog = z.infer<typeof insertAIAgentLogSchema>;
export type AIAgentLog = typeof aiAgentLogs.$inferSelect;

// User profiles for personalized dashboard
export const userProfiles = pgTable("user_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  phone: text("phone"),
  email: text("email"),
  position: text("position"),
  currentSchool: text("current_school"),
  currentDivision: text("current_division"),
  graduationYear: integer("graduation_year"),
  height: text("height"),
  heightInches: integer("height_inches"),
  weight: integer("weight"),
  gpa: decimal("gpa", { precision: 3, scale: 2 }),
  eligibility: text("eligibility"),
  eligibilityYears: integer("eligibility_years"),
  yearsPlayed: integer("years_played"),
  hasRedshirt: boolean("has_redshirt").default(false),
  transferCount: integer("transfer_count").default(0),
  snapCount2024: integer("snap_count_2024"),
  snapCountTotal: integer("snap_count_total"),
  snapCountSource: text("snap_count_source"),
  fortyTime: decimal("forty_time", { precision: 4, scale: 2 }),
  verticalJump: decimal("vertical_jump", { precision: 4, scale: 1 }),
  benchPress: integer("bench_press"),
  shuttleTime: decimal("shuttle_time", { precision: 4, scale: 2 }),
  preferredDivisions: text("preferred_divisions"),
  preferredConferences: text("preferred_conferences"),
  preferredStates: text("preferred_states"),
  preferredRegions: text("preferred_regions").array(),
  statsSummary: text("stats_summary"),
  stats: jsonb("stats"),
  offersReceived: jsonb("offers_received"),
  bio: text("bio"),
  twitterHandle: text("twitter_handle"),
  hudlLink: text("hudl_link"),
  filmLink: text("film_link"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserProfileSchema = createInsertSchema(userProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;
export type UserProfile = typeof userProfiles.$inferSelect;

// User watchlist for tracking schools
export const userWatchlist = pgTable("user_watchlist", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  schoolId: varchar("school_id").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserWatchlistSchema = createInsertSchema(userWatchlist).omit({
  id: true,
  createdAt: true,
});
export type InsertUserWatchlist = z.infer<typeof insertUserWatchlistSchema>;
export type UserWatchlist = typeof userWatchlist.$inferSelect;

// Portal Knowledge Base - stores research and insights
export const portalKnowledge = pgTable("portal_knowledge", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  category: text("category"),
  content: text("content").notNull(),
  sourceUrl: text("source_url"),
  tags: text("tags"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPortalKnowledgeSchema = createInsertSchema(portalKnowledge).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPortalKnowledge = z.infer<typeof insertPortalKnowledgeSchema>;
export type PortalKnowledge = typeof portalKnowledge.$inferSelect;

// Chat sessions for AI bot conversations
export const chatSessions = pgTable("chat_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  botType: text("bot_type").default("portal_advisor"),
  title: text("title"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertChatSessionSchema = createInsertSchema(chatSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertChatSession = z.infer<typeof insertChatSessionSchema>;
export type ChatSession = typeof chatSessions.$inferSelect;

// Chat messages within sessions
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
});
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;

// Knowledge Documents - stores research documents for AI to reference
export const knowledgeDocuments = pgTable("knowledge_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  content: text("content").notNull(),
  docType: text("doc_type").default("research"),
  pageCount: integer("page_count"),
  wordCount: integer("word_count"),
  keyTopics: text("key_topics").array(),
  timesReferenced: integer("times_referenced").default(0),
  lastReferencedAt: timestamp("last_referenced_at"),
  uploadedBy: text("uploaded_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertKnowledgeDocumentSchema = createInsertSchema(knowledgeDocuments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertKnowledgeDocument = z.infer<typeof insertKnowledgeDocumentSchema>;
export type KnowledgeDocument = typeof knowledgeDocuments.$inferSelect;

// User Activity Stats - tracks viewed, saved, contacted coaches per user
export const userActivityStats = pgTable("user_activity_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(),
  viewedCount: integer("viewed_count").default(0).notNull(),
  savedCount: integer("saved_count").default(0).notNull(),
  contactedCount: integer("contacted_count").default(0).notNull(),
  viewedCoachIds: jsonb("viewed_coach_ids").default(sql`'[]'::jsonb`),
  contactedCoachIds: jsonb("contacted_coach_ids").default(sql`'[]'::jsonb`),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type UserActivityStats = typeof userActivityStats.$inferSelect;

// Coach Tweets Cache - stores fetched tweets for individual coaches
export const coachTweetsCache = pgTable("coach_tweets_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  twitterHandle: text("twitter_handle").notNull().unique(),
  tweets: jsonb("tweets").default([]),
  fetchedAt: timestamp("fetched_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

export type CoachTweetsCache = typeof coachTweetsCache.$inferSelect;

// Coach News Cache - stores Google search results for coach/school news
export const coachNewsCache = pgTable("coach_news_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolName: text("school_name").notNull().unique(),
  newsItems: jsonb("news_items").default([]),
  fetchedAt: timestamp("fetched_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

export type CoachNewsCache = typeof coachNewsCache.$inferSelect;

// School Position Needs - What positions schools need right now
export const schoolPositionNeeds = pgTable("school_position_needs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id"),
  schoolName: text("school_name").notNull(),
  division: text("division"),
  conference: text("conference"),
  state: text("state"),
  position: text("position").notNull(),
  needLevel: text("need_level").default("medium"), // critical, high, medium, low
  spotsAvailable: integer("spots_available").default(1),
  reason: text("reason"), // graduation, transfer_out, depth, injury
  minGpa: decimal("min_gpa", { precision: 3, scale: 2 }),
  scholarshipAvailable: boolean("scholarship_available").default(false),
  preferredYears: text("preferred_years").array(), // ['JR', 'SR', 'GR']
  preferredHeight: text("preferred_height"),
  preferredWeight: text("preferred_weight"),
  notes: text("notes"),
  sourceUrl: text("source_url"),
  source: text("source").default("manual"), // 'twitter', 'news', 'coaching_change', 'manual'
  sourceTweetId: text("source_tweet_id"),
  confidenceScore: integer("confidence_score").default(50), // 0-100
  aiExtracted: boolean("ai_extracted").default(false),
  verified: boolean("verified").default(false),
  playerName: text("player_name"), // Player who left (creating the need)
  detectedAt: timestamp("detected_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSchoolPositionNeedSchema = createInsertSchema(schoolPositionNeeds).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSchoolPositionNeed = z.infer<typeof insertSchoolPositionNeedSchema>;
export type SchoolPositionNeed = typeof schoolPositionNeeds.$inferSelect;

// Opportunity Matches - AI-calculated matches between athletes and schools
export const opportunityMatches = pgTable("opportunity_matches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userProfileId: varchar("user_profile_id").notNull(),
  userId: varchar("user_id").notNull(),
  schoolPositionNeedId: varchar("school_position_need_id"),
  schoolName: text("school_name").notNull(),
  division: text("division"),
  conference: text("conference"),
  position: text("position").notNull(),
  fitScore: integer("fit_score").default(0), // 0-100 overall score
  positionNeedScore: integer("position_need_score").default(0), // How badly they need this position
  levelFitScore: integer("level_fit_score").default(0), // Division/competition level match
  academicFitScore: integer("academic_fit_score").default(0), // GPA match
  geographicFitScore: integer("geographic_fit_score").default(0), // Location preference match
  athleticFitScore: integer("athletic_fit_score").default(0), // Stats/measurables match
  matchReasons: text("match_reasons").array(),
  spotsAvailable: integer("spots_available"),
  scholarshipAvailable: boolean("scholarship_available"),
  status: text("status").default("new"), // new, viewed, contacted, applied, dismissed
  viewedAt: timestamp("viewed_at"),
  contactedAt: timestamp("contacted_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOpportunityMatchSchema = createInsertSchema(opportunityMatches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOpportunityMatch = z.infer<typeof insertOpportunityMatchSchema>;
export type OpportunityMatch = typeof opportunityMatches.$inferSelect;

// School Rosters - player data from SportsData.io
export const schoolRosters = pgTable("school_rosters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schoolId: varchar("school_id"),
  schoolName: text("school_name").notNull(),
  playerName: text("player_name").notNull(),
  position: text("position"),
  jerseyNumber: text("jersey_number"),
  classYear: text("class_year"), // FR, SO, JR, SR, GR
  height: text("height"),
  weight: text("weight"),
  hometown: text("hometown"),
  highSchool: text("high_school"),
  isStarter: boolean("is_starter").default(false),
  isInjured: boolean("is_injured").default(false),
  injuryStatus: text("injury_status"),
  depthChartPosition: integer("depth_chart_position"),
  sportsDataId: text("sportsdata_id"),
  source: text("source").default("manual"),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSchoolRosterSchema = createInsertSchema(schoolRosters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSchoolRoster = z.infer<typeof insertSchoolRosterSchema>;
export type SchoolRoster = typeof schoolRosters.$inferSelect;

// AI Agent Sessions - tracks AI agent conversations and decisions
export const aiAgentSessions = pgTable("ai_agent_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  agentType: text("agent_type").notNull(), // portal_advisor, admin_copilot, intel_processor
  userId: varchar("user_id"),
  status: text("status").default("active"), // active, completed, error
  context: jsonb("context"),
  summary: text("summary"),
  actionsPerformed: integer("actions_performed").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertAIAgentSessionSchema = createInsertSchema(aiAgentSessions).omit({
  id: true,
  createdAt: true,
});
export type InsertAIAgentSession = z.infer<typeof insertAIAgentSessionSchema>;
export type AIAgentSession = typeof aiAgentSessions.$inferSelect;

// Outreach Templates - email/message templates for contacting coaches
export const outreachTemplates = pgTable("outreach_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  category: text("category").default("introduction"), // introduction, follow_up, thank_you
  variables: text("variables").array(), // ['{name}', '{school}', '{position}']
  isDefault: boolean("is_default").default(false),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOutreachTemplateSchema = createInsertSchema(outreachTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOutreachTemplate = z.infer<typeof insertOutreachTemplateSchema>;
export type OutreachTemplate = typeof outreachTemplates.$inferSelect;

// Player Profile Stats - detailed athletic stats for matching
export const playerProfileStats = pgTable("player_profile_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  fortyYardDash: decimal("forty_yard_dash", { precision: 4, scale: 2 }),
  verticalJump: decimal("vertical_jump", { precision: 4, scale: 1 }),
  benchPress: integer("bench_press"),
  shuttle: decimal("shuttle", { precision: 4, scale: 2 }),
  broadJump: decimal("broad_jump", { precision: 5, scale: 1 }),
  threeConeDrill: decimal("three_cone_drill", { precision: 4, scale: 2 }),
  heightInches: integer("height_inches"),
  weight: integer("weight"),
  wingspan: decimal("wingspan", { precision: 4, scale: 1 }),
  handSize: decimal("hand_size", { precision: 4, scale: 2 }),
  verified: boolean("verified").default(false),
  verifiedAt: timestamp("verified_at"),
  verifiedBy: varchar("verified_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPlayerProfileStatsSchema = createInsertSchema(playerProfileStats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPlayerProfileStats = z.infer<typeof insertPlayerProfileStatsSchema>;
export type PlayerProfileStats = typeof playerProfileStats.$inferSelect;

// Movement Alerts - school change detection from Green Book syncs
export const movementAlerts = pgTable("movement_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  coachName: text("coach_name").notNull(),
  databaseSchool: text("database_school"),
  incomingSchool: text("incoming_school"),
  source: text("source").default("green_book"), // green_book, manual_import, api_sync
  twitterConfirmed: boolean("twitter_confirmed").default(false),
  twitterConfidenceScore: real("twitter_confidence_score"),
  twitterBioText: text("twitter_bio_text"),
  twitterEvidenceUrl: text("twitter_evidence_url"),
  status: text("status").default("pending"), // pending, confirmed, dismissed, researching
  resolvedBy: varchar("resolved_by"),
  resolvedAt: timestamp("resolved_at"),
  detectedAt: timestamp("detected_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMovementAlertSchema = createInsertSchema(movementAlerts).omit({
  id: true,
  detectedAt: true,
  resolvedAt: true,
  createdAt: true,
});
export type InsertMovementAlert = z.infer<typeof insertMovementAlertSchema>;
export type MovementAlert = typeof movementAlerts.$inferSelect;

// Coach Movement History - track all school changes over time
export const coachMovementHistory = pgTable("coach_movement_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  coachId: varchar("coach_id").notNull(),
  previousSchool: text("previous_school"),
  newSchool: text("new_school"),
  previousPosition: text("previous_position"),
  newPosition: text("new_position"),
  moveDate: timestamp("move_date").defaultNow(),
  source: text("source"), // green_book, twitter, news, admin_entry
  sourceUrl: text("source_url"),
  notes: text("notes"),
  verifiedBy: varchar("verified_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCoachMovementHistorySchema = createInsertSchema(coachMovementHistory).omit({
  id: true,
  createdAt: true,
});
export type InsertCoachMovementHistory = z.infer<typeof insertCoachMovementHistorySchema>;
export type CoachMovementHistory = typeof coachMovementHistory.$inferSelect;

// Automation Logs - Track all n8n/Apify API calls
export const automationLogs = pgTable("automation_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  endpoint: text("endpoint").notNull(),
  method: text("method").default("POST"),
  payload: jsonb("payload"),
  success: boolean("success").default(true),
  errorMessage: text("error_message"),
  responseData: jsonb("response_data"),
  source: text("source").default("n8n"), // n8n, apify, manual
  ipAddress: text("ip_address"),
  executionTimeMs: integer("execution_time_ms"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAutomationLogSchema = createInsertSchema(automationLogs).omit({
  id: true,
  createdAt: true,
});
export type InsertAutomationLog = z.infer<typeof insertAutomationLogSchema>;
export type AutomationLog = typeof automationLogs.$inferSelect;

// Player Leads - prospects identified from Twitter/social media
export const playerLeads = pgTable("player_leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerName: varchar("player_name", { length: 255 }),
  twitterHandle: varchar("twitter_handle", { length: 255 }),
  position: varchar("position", { length: 50 }),
  currentSchool: varchar("current_school", { length: 255 }),
  eligibility: varchar("eligibility", { length: 50 }),
  tweetText: text("tweet_text"),
  tweetUrl: text("tweet_url"),
  postedAt: timestamp("posted_at", { withTimezone: true }),
  leadStatus: varchar("lead_status", { length: 50 }).default("new"), // new, contacted, qualified, converted, dismissed
  priority: varchar("priority", { length: 20 }).default("medium"), // low, medium, high
  notes: text("notes"),
  contactedAt: timestamp("contacted_at", { withTimezone: true }),
  confidenceScore: integer("confidence_score").default(50), // 0-100
  userId: varchar("user_id", { length: 255 }), // linked user after conversion
  convertedAt: timestamp("converted_at", { withTimezone: true }), // when lead was converted to user
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const insertPlayerLeadSchema = createInsertSchema(playerLeads).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPlayerLead = z.infer<typeof insertPlayerLeadSchema>;
export type PlayerLead = typeof playerLeads.$inferSelect;

// Depth chart players
export const depthChartPlayers = pgTable("depth_chart_players", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  school: varchar("school", { length: 255 }).notNull(),
  position: varchar("position", { length: 20 }).notNull(),
  playerName: varchar("player_name", { length: 255 }).notNull(),
  depthPosition: integer("depth_position").default(1),
  isTransfer: boolean("is_transfer").default(false),
  isFreshman: boolean("is_freshman").default(false),
  sourceUrl: text("source_url"),
  scrapedAt: timestamp("scraped_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Admin Notes - for admin-user communication
// Supports: private intel, shared coaching advice, call/email logs, board updates
export const adminNotes = pgTable("admin_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  adminId: varchar("admin_id").references(() => users.id).notNull(),
  note: text("note").notNull(),
  noteType: text("note_type").default("general"),
  // noteType values:
  // - 'general' (default internal note)
  // - 'call_log' (phone call summary)
  // - 'email_log' (email sent on behalf)
  // - 'board_update' (status change explanation)
  // - 'coaching_advice' (Portal Advisor style tip - usually visible to user)
  // - 'gm_intel' (GM discovery notes - internal)
  // - 'conflict_resolution' (data conflict notes - internal)
  isVisibleToUser: boolean("is_visible_to_user").default(false),
  relatedCoachId: uuid("related_coach_id").references(() => coaches.id),
  // relatedCoachId links the note to a specific coach
  // Example: "Spoke with Coach Smith, he's interested in your film"
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAdminNoteSchema = createInsertSchema(adminNotes).omit({
  id: true,
  createdAt: true,
});
export type InsertAdminNote = z.infer<typeof insertAdminNoteSchema>;
export type AdminNote = typeof adminNotes.$inferSelect;

// Admin Actions - log admin activities on behalf of users
// Supports: concierge service, audit trail, user activity feed
export const adminActions = pgTable("admin_actions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  adminId: varchar("admin_id").references(() => users.id).notNull(),
  actionType: text("action_type").notNull(),
  // actionType values:
  // - 'email_sent' (admin emailed coach on behalf of user)
  // - 'call_made' (admin called coach on behalf of user)
  // - 'coach_saved' (admin added coach to user's board)
  // - 'coach_removed' (admin removed coach from user's board)
  // - 'status_updated' (admin changed board item status)
  // - 'reminder_set' (admin set follow-up reminder)
  // - 'lead_assigned' (admin assigned a player lead to user)
  targetType: text("target_type"),
  // targetType values:
  // - 'coach' (action related to a coach)
  // - 'lead' (action related to a player lead)
  // - 'board' (action related to user's board item)
  targetId: varchar("target_id"),
  // targetId references the specific entity (coach.id, lead.id, savedCoach.id)
  details: jsonb("details"),
  // details stores action-specific data:
  // For email_sent: { coachName, coachEmail, subject, body, sentAt }
  // For call_made: { coachName, coachPhone, duration, notes, calledAt }
  // For status_updated: { oldStatus, newStatus, reason }
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAdminActionSchema = createInsertSchema(adminActions).omit({
  id: true,
  createdAt: true,
});
export type InsertAdminAction = z.infer<typeof insertAdminActionSchema>;
export type AdminAction = typeof adminActions.$inferSelect;

// Dashboard Stats Interface - for Admin Activity Dashboard
export interface DashboardStats {
  totalUsers: number;
  newUsersToday: number;
  activeSubscriptions: number;
  newLeadsToday: number;
  adminActionsToday: number;
  mrrEstimate: number;
  recentActivity: {
    id: string;
    type: 'signup' | 'lead_converted' | 'subscription';
    name: string;
    timestamp: string;
  }[];
  conciergeQueue: {
    userId: string;
    userName: string;
    email: string;
    createdAt: string;
    hasBoard: boolean;
  }[];
  systemHealth: {
    database: boolean;
    twitter: boolean;
    stripe: boolean;
  };
}

// Page Views - internal analytics tracking
export const pageViews = pgTable("page_views", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  path: text("path").notNull(),
  visitorId: text("visitor_id").notNull(),
  userId: varchar("user_id"),
  userAgent: text("user_agent"),
  referrer: text("referrer"),
  country: text("country"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPageViewSchema = createInsertSchema(pageViews).omit({
  id: true,
  createdAt: true,
});
export type InsertPageView = z.infer<typeof insertPageViewSchema>;
export type PageView = typeof pageViews.$inferSelect;
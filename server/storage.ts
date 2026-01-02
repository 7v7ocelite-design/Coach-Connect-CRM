import { drizzle } from "drizzle-orm/node-postgres";
import { eq, ilike, or, desc, asc, sql, and, count, isNull } from "drizzle-orm";
import pg from "pg";
import { 
  coaches, 
  coachingChanges, 
  rosterOpportunities,
  users,
  savedCoaches,
  syncLogs,
  opportunityAlerts,
  dashboardLayouts,
  schools,
  staffContacts,
  coachMovements,
  userNotifications,
  userProfiles,
  schoolPositionNeeds,
  opportunityMatches,
  coachInteractions,
  starredCoaches,
  coachTasks,
  pendingCoachUpdates,
  pendingFieldUpdates,
  adminBoardCoaches,
  adminCoachUserLinks,
  adminContactLogs,
  movementAlerts,
  coachMovementHistory,
  portalEntries,
  automationLogs,
  type Coach,
  type InsertCoach,
  type CoachingChange,
  type InsertCoachingChange,
  type RosterOpportunity,
  type InsertRosterOpportunity,
  type User,
  type InsertUser,
  type SavedCoach,
  type SyncLog,
  type InsertSyncLog,
  type OpportunityAlert,
  type InsertOpportunityAlert,
  type DashboardLayout,
  type InsertDashboardLayout,
  type School,
  type InsertSchool,
  type StaffContact,
  type InsertStaffContact,
  type CoachMovement,
  type InsertCoachMovement,
  type UserNotification,
  type InsertUserNotification,
  type UserProfile,
  type InsertUserProfile,
  type SchoolPositionNeed,
  type InsertSchoolPositionNeed,
  type OpportunityMatch,
  type InsertOpportunityMatch,
  type CoachInteraction,
  type InsertCoachInteraction,
  type StarredCoach,
  type InsertStarredCoach,
  type PendingCoachUpdate,
  type InsertPendingCoachUpdate,
  type PendingFieldUpdate,
  type InsertPendingFieldUpdate,
  type AdminBoardCoach,
  type InsertAdminBoardCoach,
  type AdminCoachUserLink,
  type InsertAdminCoachUserLink,
  type AdminContactLog,
  type InsertAdminContactLog,
  type MovementAlert,
  type InsertMovementAlert,
  type CoachMovementHistory,
  type InsertCoachMovementHistory,
  type PortalEntry,
  type InsertPortalEntry,
  type AutomationLog,
  type InsertAutomationLog
} from "@shared/schema";

const { Pool } = pg;

export interface IStorage {
  // Coach operations
  getCoaches(filters?: { division?: string; search?: string }): Promise<Coach[]>;
  getCoach(id: string): Promise<Coach | undefined>;
  createCoach(coach: InsertCoach): Promise<Coach>;
  updateCoach(id: string, coach: Partial<InsertCoach>): Promise<Coach | undefined>;
  deleteCoach(id: string): Promise<boolean>;
  
  // Coaching changes
  getCoachingChanges(): Promise<CoachingChange[]>;
  createCoachingChange(change: InsertCoachingChange): Promise<CoachingChange>;
  
  // Roster opportunities
  getRosterOpportunities(): Promise<RosterOpportunity[]>;
  createRosterOpportunity(opportunity: InsertRosterOpportunity): Promise<RosterOpportunity>;
  
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserPassword(userId: string, hashedPassword: string): Promise<User | undefined>;
  updateUserStripeInfo(userId: string, stripeInfo: { stripeCustomerId?: string; stripeSubscriptionId?: string | null }): Promise<User | undefined>;
  updateUserSubscription(userId: string, subscriptionData: { stripeSubscriptionId?: string | null; subscriptionStatus?: string; subscriptionPriceId?: string | null; subscriptionCurrentPeriodEnd?: Date | null }): Promise<User | undefined>;
  
  // Admin operations
  createOrUpdateAdmin(email: string, hashedPassword: string): Promise<User>;
  getAdminByEmail(email: string): Promise<User | undefined>;
  
  // Saved coaches
  getSavedCoaches(userId: string): Promise<any[]>;
  getSavedCoachIds(userId: string): Promise<string[]>;
  saveCoach(userId: string, coachId: string, priority?: string, status?: string): Promise<any>;
  unsaveCoach(userId: string, coachId: string): Promise<boolean>;
  isSaved(userId: string, coachId: string): Promise<boolean>;
  updateSavedCoach(userId: string, savedCoachId: string, updates: { priority?: string; status?: string; notes?: string }): Promise<any>;
  
  // Admin stats
  getAdminStats(): Promise<{ totalUsers: number; paidSubscribers: number; totalCoaches: number }>;
  getDepthChartCount(): Promise<number>;
  getRecentUsers(limit?: number): Promise<User[]>;
  getAllUsers(filters?: { status?: string; search?: string }): Promise<User[]>;
  updateUserSubscriptionStatus(userId: string, status: string): Promise<User | undefined>;
  
  // Sync operations
  getSyncLogs(limit?: number): Promise<SyncLog[]>;
  createSyncLog(log: InsertSyncLog): Promise<SyncLog>;
  upsertCoach(coach: InsertCoach, source?: string): Promise<{ status: 'added' | 'updated' | 'unchanged' | 'movement_detected'; coach: Coach; movementAlertId?: string }>;
  getCoachByEmail(email: string): Promise<Coach | undefined>;
  
  // Opportunity alerts
  getOpportunityAlerts(filters?: { type?: string; activeOnly?: boolean }): Promise<OpportunityAlert[]>;
  getOpportunityAlert(id: string): Promise<OpportunityAlert | undefined>;
  createOpportunityAlert(alert: InsertOpportunityAlert): Promise<OpportunityAlert>;
  updateOpportunityAlert(id: string, alert: Partial<InsertOpportunityAlert>): Promise<OpportunityAlert | undefined>;
  deleteOpportunityAlert(id: string): Promise<boolean>;
  getSchoolNames(): Promise<string[]>;
  upsertSchool(data: {
    name: string;
    nickname?: string;
    conference?: string;
    division?: string;
    levelOfPlay?: string;
    colors?: string;
    address?: string;
    website?: string;
    facebook?: string;
    twitter?: string;
    instagram?: string;
    gameDayPhone?: string;
    officePhone?: string;
    stadiumName?: string;
    fieldSurface?: string;
    capacity?: string;
  }): Promise<School & { isNew: boolean }>;
  getSchoolByName(name: string): Promise<{ school: School; coachCount: number } | null>;
  coachExistsByEmail(email: string): Promise<boolean>;
  schoolExistsByName(name: string): Promise<boolean>;
  
  // Dashboard layouts
  getDashboardLayout(userId: string): Promise<DashboardLayout | undefined>;
  saveDashboardLayout(userId: string, widgetOrder: string[], hiddenWidgets?: string[]): Promise<DashboardLayout>;
  
  // User profiles
  getUserProfile(userId: string): Promise<UserProfile | undefined>;
  createUserProfile(profile: InsertUserProfile): Promise<UserProfile>;
  updateUserProfile(userId: string, updates: Partial<InsertUserProfile>): Promise<UserProfile | undefined>;
  
  // School Position Needs
  getSchoolPositionNeeds(filters?: { position?: string; division?: string; needLevel?: string }): Promise<SchoolPositionNeed[]>;
  getSchoolPositionNeed(id: string): Promise<SchoolPositionNeed | undefined>;
  createSchoolPositionNeed(need: InsertSchoolPositionNeed): Promise<SchoolPositionNeed>;
  updateSchoolPositionNeed(id: string, updates: Partial<InsertSchoolPositionNeed>): Promise<SchoolPositionNeed | undefined>;
  deleteSchoolPositionNeed(id: string): Promise<boolean>;
  getPositionNeedsStats(): Promise<{ bySource: { source: string; count: number }[]; byLevel: { level: string; count: number }[]; total: number; verified: number; aiExtracted: number }>;
  
  // Opportunity Matches
  getOpportunityMatches(userId: string): Promise<OpportunityMatch[]>;
  getOpportunityMatch(id: string): Promise<OpportunityMatch | undefined>;
  createOpportunityMatch(match: InsertOpportunityMatch): Promise<OpportunityMatch>;
  updateOpportunityMatch(id: string, updates: Partial<InsertOpportunityMatch>): Promise<OpportunityMatch | undefined>;
  deleteOpportunityMatchesForUser(userId: string): Promise<number>;
  
  // Coach Interactions (CRM)
  getCoachInteractions(coachId: string, userId: string): Promise<any[]>;
  getCoachInteractionsForUser(userId: string, limit?: number): Promise<any[]>;
  createCoachInteraction(interaction: { coachId: string; userId: string; actionType: string; notes?: string; contactedAt?: Date }): Promise<any>;
  getLastContactForCoach(coachId: string, userId: string): Promise<Date | null>;
  getInteractionCountForCoach(coachId: string, userId: string): Promise<number>;
  
  // Starred Coaches
  getStarredCoaches(userId: string): Promise<string[]>;
  isCoachStarred(coachId: string, userId: string): Promise<boolean>;
  starCoach(coachId: string, userId: string): Promise<any>;
  unstarCoach(coachId: string, userId: string): Promise<boolean>;
  
  // Coach Tasks/Reminders
  getCoachTasks(userId: string): Promise<any[]>;
  getCoachTasksForAdmin(): Promise<any[]>;
  createCoachTask(task: { coachId: string; userId: string; taskText: string; reminderDate: Date }): Promise<any>;
  updateCoachTask(taskId: string, userId: string, updates: { completed?: boolean; taskText?: string; reminderDate?: Date }): Promise<any>;
  deleteCoachTask(taskId: string, userId: string): Promise<boolean>;
  
  // Pending Coach Updates (Movement Detection)
  getPendingCoachUpdates(status?: string): Promise<any[]>;
  getPendingCoachUpdate(id: string): Promise<any>;
  createPendingCoachUpdate(update: { coachId: string; detectedSchool?: string; detectedPosition?: string; previousSchool?: string; previousPosition?: string; source: string; sourceUrl?: string; sourceText?: string; confidenceScore?: number }): Promise<any>;
  reviewPendingCoachUpdate(id: string, status: 'approved' | 'dismissed', reviewedBy: string): Promise<any>;
  getCoachesWithTwitter(): Promise<any[]>;
  updateCoachVerificationStatus(coachId: string, status: 'verified' | 'unverified' | 'movement_detected'): Promise<any>;
  
  // Movement Alerts (Green Book sync school changes)
  getMovementAlerts(status?: string): Promise<MovementAlert[]>;
  getMovementAlert(id: string): Promise<MovementAlert | undefined>;
  createMovementAlert(alert: InsertMovementAlert): Promise<MovementAlert>;
  updateMovementAlert(id: string, updates: Partial<InsertMovementAlert>): Promise<MovementAlert | undefined>;
  resolveMovementAlert(id: string, status: 'confirmed' | 'dismissed', resolvedBy: string): Promise<MovementAlert | undefined>;
  getMovementAlertsCount(): Promise<number>;
  
  // Coach Movement History
  getCoachMovementHistory(coachId: string): Promise<CoachMovementHistory[]>;
  createCoachMovementHistory(entry: InsertCoachMovementHistory): Promise<CoachMovementHistory>;
  
  // Automation API (n8n/Apify integration)
  createPortalEntry(entry: InsertPortalEntry): Promise<PortalEntry>;
  getPortalEntries(filters?: { status?: string; position?: string }): Promise<PortalEntry[]>;
  getPortalEntryByPlayerAndSchool(playerName: string, fromSchool: string): Promise<PortalEntry | undefined>;
  createAutomationLog(log: InsertAutomationLog): Promise<AutomationLog>;
  getAutomationLogs(limit?: number): Promise<AutomationLog[]>;
  createPendingCoachUpdateFromAutomation(data: { coachName: string; field: string; oldValue?: string; newValue: string; source: string }): Promise<any>;
  
  // Health check
  healthCheck(): Promise<boolean>;
  
  // Admin: Interested Users for Coach
  getInterestedUsersForCoach(coachId: string): Promise<{ id: string; name: string | null; email: string; position: string | null; subscriptionStatus: string | null; savedAt: Date | null }[]>;
}

export class DatabaseStorage implements IStorage {
  private db;

  constructor() {
    const isSupabase = process.env.DATABASE_URL?.includes('supabase') || 
                       process.env.DATABASE_URL?.includes('pooler.supabase');
    
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isSupabase ? { rejectUnauthorized: false } : undefined,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
      max: 10,
    });
    this.db = drizzle(pool);
  }

  async getCoaches(filters?: { division?: string; search?: string; state?: string; position?: string }): Promise<any[]> {
    const conditions: any[] = [];
    
    // Always exclude archived coaches
    conditions.push(
      or(
        eq(coaches.isArchived, false),
        isNull(coaches.isArchived)
      )
    );
    
    if (filters?.division) {
      conditions.push(
        or(
          eq(coaches.divisionLevel, filters.division),
          ilike(schools.division, `%${filters.division}%`),
          ilike(schools.levelOfPlay, `%${filters.division}%`)
        )
      );
    }
    
    if (filters?.search) {
      conditions.push(
        or(
          ilike(coaches.firstName, `%${filters.search}%`),
          ilike(coaches.lastName, `%${filters.search}%`),
          ilike(coaches.schoolName, `%${filters.search}%`),
          ilike(coaches.positionTitle, `%${filters.search}%`),
          ilike(coaches.state, `%${filters.search}%`)
        )
      );
    }
    
    if (filters?.state) {
      conditions.push(eq(coaches.state, filters.state));
    }

    if (filters?.position) {
      conditions.push(ilike(coaches.positionTitle, `%${filters.position}%`));
    }
    
    const query = this.db
      .select({
        id: coaches.id,
        firstName: coaches.firstName,
        lastName: coaches.lastName,
        email: coaches.email,
        phone: coaches.phone,
        schoolName: coaches.schoolName,
        positionTitle: coaches.positionTitle,
        yearsExperience: coaches.yearsExperience,
        sport: coaches.sport,
        divisionLevel: coaches.divisionLevel,
        state: coaches.state,
        bio: coaches.bio,
        isVerified: coaches.isVerified,
        socialMedia: coaches.socialMedia,
        twitter: coaches.twitter,
        userId: coaches.userId,
        isGM: coaches.isGM,
        gmVerified: coaches.gmVerified,
        gmPriority: coaches.gmPriority,
        gmNotes: coaches.gmNotes,
        featuredContact: coaches.featuredContact,
        createdAt: coaches.createdAt,
        updatedAt: coaches.updatedAt,
        schoolDivision: schools.division,
        schoolConference: schools.conference,
        schoolNickname: schools.nickname,
        schoolLevelOfPlay: schools.levelOfPlay,
        schoolColors: schools.colors,
        schoolWebsite: schools.website,
        schoolTwitter: schools.twitter,
        schoolState: schools.state,
      })
      .from(coaches)
      .leftJoin(schools, ilike(schools.name, coaches.schoolName));
    
    let finalQuery = conditions.length > 0 
      ? query.where(and(...conditions))
      : query;
    
    const result = await finalQuery.orderBy(desc(coaches.createdAt));
    return result;
  }

  async getCoach(id: string): Promise<Coach | undefined> {
    const result = await this.db.select().from(coaches).where(eq(coaches.id, id));
    return result[0];
  }

  async createCoach(insertCoach: InsertCoach): Promise<Coach> {
    const result = await this.db.insert(coaches).values(insertCoach).returning();
    return result[0];
  }

  async updateCoach(id: string, updateData: Partial<InsertCoach>): Promise<Coach | undefined> {
    const result = await this.db
      .update(coaches)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(coaches.id, id))
      .returning();
    return result[0];
  }

  async deleteCoach(id: string): Promise<boolean> {
    const result = await this.db.delete(coaches).where(eq(coaches.id, id)).returning();
    return result.length > 0;
  }

  async getCoachingChanges(): Promise<CoachingChange[]> {
    return await this.db.select().from(coachingChanges).orderBy(desc(coachingChanges.fireDate));
  }

  async createCoachingChange(change: InsertCoachingChange): Promise<CoachingChange> {
    const result = await this.db.insert(coachingChanges).values(change).returning();
    return result[0];
  }

  async getRosterOpportunities(): Promise<RosterOpportunity[]> {
    return await this.db.select().from(rosterOpportunities).orderBy(desc(rosterOpportunities.createdAt));
  }

  async createRosterOpportunity(opportunity: InsertRosterOpportunity): Promise<RosterOpportunity> {
    const result = await this.db.insert(rosterOpportunities).values(opportunity).returning();
    return result[0];
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.email, email));
    return result[0];
  }

  async getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.stripeCustomerId, stripeCustomerId));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await this.db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async updateUserPassword(userId: string, hashedPassword: string): Promise<User | undefined> {
    const result = await this.db
      .update(users)
      .set({ password: hashedPassword })
      .where(eq(users.id, userId))
      .returning();
    return result[0];
  }

  async updateUserStripeInfo(userId: string, stripeInfo: { stripeCustomerId?: string; stripeSubscriptionId?: string | null }): Promise<User | undefined> {
    const result = await this.db
      .update(users)
      .set(stripeInfo)
      .where(eq(users.id, userId))
      .returning();
    return result[0];
  }

  async updateUserSubscription(userId: string, subscriptionData: { 
    stripeSubscriptionId?: string | null; 
    subscriptionStatus?: string; 
    subscriptionPriceId?: string | null; 
    subscriptionCurrentPeriodEnd?: Date | null 
  }): Promise<User | undefined> {
    const result = await this.db
      .update(users)
      .set(subscriptionData)
      .where(eq(users.id, userId))
      .returning();
    return result[0];
  }

  async createOrUpdateAdmin(email: string, hashedPassword: string): Promise<User> {
    const existing = await this.getUserByEmail(email);
    if (existing) {
      const result = await this.db
        .update(users)
        .set({ password: hashedPassword, isAdmin: true })
        .where(eq(users.id, existing.id))
        .returning();
      return result[0];
    }
    const result = await this.db.insert(users).values({
      email,
      password: hashedPassword,
      isAdmin: true,
    }).returning();
    return result[0];
  }

  async getAdminByEmail(email: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.email, email));
    const user = result[0];
    if (user && user.isAdmin) {
      return user;
    }
    return undefined;
  }

  // Stripe data queries from stripe schema
  async getProduct(productId: string) {
    const result = await this.db.execute(
      sql`SELECT * FROM stripe.products WHERE id = ${productId}`
    );
    return result.rows[0] || null;
  }

  async listProducts(active = true) {
    const result = await this.db.execute(
      sql`SELECT * FROM stripe.products WHERE active = ${active}`
    );
    return result.rows;
  }

  async listProductsWithPrices(active = true) {
    const result = await this.db.execute(
      sql`
        SELECT 
          p.id as product_id,
          p.name as product_name,
          p.description as product_description,
          p.active as product_active,
          p.metadata as product_metadata,
          pr.id as price_id,
          pr.unit_amount,
          pr.currency,
          pr.recurring,
          pr.active as price_active
        FROM stripe.products p
        LEFT JOIN stripe.prices pr ON pr.product = p.id AND pr.active = true
        WHERE p.active = ${active}
        ORDER BY p.id, pr.unit_amount
      `
    );
    return result.rows;
  }

  async getPrice(priceId: string) {
    const result = await this.db.execute(
      sql`SELECT * FROM stripe.prices WHERE id = ${priceId}`
    );
    return result.rows[0] || null;
  }

  async getSubscription(subscriptionId: string) {
    const result = await this.db.execute(
      sql`SELECT * FROM stripe.subscriptions WHERE id = ${subscriptionId}`
    );
    return result.rows[0] || null;
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.db.execute(sql`SELECT 1`);
      return true;
    } catch {
      return false;
    }
  }

  // Admin: Get users who saved a specific coach
  async getInterestedUsersForCoach(coachId: string): Promise<{ id: string; name: string | null; email: string; position: string | null; subscriptionStatus: string | null; savedAt: Date | null }[]> {
    const result = await this.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        position: users.position,
        subscriptionStatus: users.subscriptionStatus,
        savedAt: savedCoaches.createdAt,
      })
      .from(savedCoaches)
      .innerJoin(users, eq(savedCoaches.userId, users.id))
      .where(eq(savedCoaches.coachId, coachId))
      .orderBy(desc(savedCoaches.createdAt));
    
    return result;
  }

  // Saved coaches methods
  async getSavedCoaches(userId: string): Promise<any[]> {
    const result = await this.db
      .select({
        id: savedCoaches.id,
        userId: savedCoaches.userId,
        coachId: savedCoaches.coachId,
        priority: savedCoaches.priority,
        status: savedCoaches.status,
        notes: savedCoaches.notes,
        positionOrder: savedCoaches.positionOrder,
        contactedAt: savedCoaches.contactedAt,
        respondedAt: savedCoaches.respondedAt,
        createdAt: savedCoaches.createdAt,
        updatedAt: savedCoaches.updatedAt,
        coach: {
          id: coaches.id,
          firstName: coaches.firstName,
          lastName: coaches.lastName,
          email: coaches.email,
          phone: coaches.phone,
          schoolName: coaches.schoolName,
          positionTitle: coaches.positionTitle,
          divisionLevel: coaches.divisionLevel,
          state: coaches.state,
          socialMedia: coaches.socialMedia,
        }
      })
      .from(savedCoaches)
      .leftJoin(coaches, eq(savedCoaches.coachId, coaches.id))
      .where(eq(savedCoaches.userId, userId))
      .orderBy(desc(savedCoaches.createdAt));
    return result;
  }

  async getSavedCoachIds(userId: string): Promise<string[]> {
    const result = await this.db
      .select({ coachId: savedCoaches.coachId })
      .from(savedCoaches)
      .where(eq(savedCoaches.userId, userId));
    return result.map(r => r.coachId);
  }

  async saveCoach(userId: string, coachId: string, priority = "target", status = "researching"): Promise<SavedCoach> {
    // Check if already saved
    const existing = await this.db
      .select()
      .from(savedCoaches)
      .where(and(eq(savedCoaches.userId, userId), eq(savedCoaches.coachId, coachId)));
    
    if (existing.length > 0) {
      return existing[0];
    }

    const result = await this.db
      .insert(savedCoaches)
      .values({ userId, coachId, priority, status })
      .returning();
    return result[0];
  }

  async unsaveCoach(userId: string, coachId: string): Promise<boolean> {
    const result = await this.db
      .delete(savedCoaches)
      .where(and(eq(savedCoaches.userId, userId), eq(savedCoaches.coachId, coachId)))
      .returning();
    return result.length > 0;
  }

  async isSaved(userId: string, coachId: string): Promise<boolean> {
    const result = await this.db
      .select()
      .from(savedCoaches)
      .where(and(eq(savedCoaches.userId, userId), eq(savedCoaches.coachId, coachId)));
    return result.length > 0;
  }

  async updateSavedCoach(userId: string, savedCoachId: string, updates: { priority?: string; status?: string; notes?: string }): Promise<any> {
    const result = await this.db
      .update(savedCoaches)
      .set(updates)
      .where(and(eq(savedCoaches.id, savedCoachId), eq(savedCoaches.userId, userId)))
      .returning();
    return result[0] || null;
  }

  async getAdminStats(): Promise<{ totalUsers: number; paidSubscribers: number; totalCoaches: number }> {
    const [userCount, subscriberCount, coachCount] = await Promise.all([
      this.db.select({ count: sql<number>`count(*)` }).from(users),
      this.db.select({ count: sql<number>`count(*)` }).from(users).where(eq(users.subscriptionStatus, "active")),
      this.db.select({ count: sql<number>`count(*)` }).from(coaches),
    ]);
    
    return {
      totalUsers: Number(userCount[0]?.count || 0),
      paidSubscribers: Number(subscriberCount[0]?.count || 0),
      totalCoaches: Number(coachCount[0]?.count || 0),
    };
  }

  async getDepthChartCount(): Promise<number> {
    const result = await this.db.select({ count: sql<number>`count(DISTINCT school)` }).from(depthChartPlayers);
    return Number(result[0]?.count || 0);
  }

  async getRecentUsers(limit = 10): Promise<User[]> {
    const result = await this.db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(limit);
    return result;
  }

  async getAllUsers(filters?: { status?: string; search?: string }): Promise<User[]> {
    const conditions: any[] = [];
    
    if (filters?.status === "premium") {
      conditions.push(eq(users.subscriptionStatus, "active"));
    } else if (filters?.status === "free") {
      conditions.push(or(eq(users.subscriptionStatus, "inactive"), sql`${users.subscriptionStatus} IS NULL`));
    }
    
    if (filters?.search) {
      conditions.push(
        or(
          ilike(users.email, `%${filters.search}%`),
          ilike(users.name, `%${filters.search}%`)
        )
      );
    }
    
    let query = this.db.select().from(users);
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    const result = await query.orderBy(desc(users.createdAt));
    return result;
  }

  async updateUserSubscriptionStatus(userId: string, status: string): Promise<User | undefined> {
    const result = await this.db
      .update(users)
      .set({ subscriptionStatus: status })
      .where(eq(users.id, userId))
      .returning();
    return result[0];
  }

  async getSyncLogs(limit = 20): Promise<SyncLog[]> {
    const result = await this.db
      .select()
      .from(syncLogs)
      .orderBy(desc(syncLogs.syncedAt))
      .limit(limit);
    return result;
  }

  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    const result = await this.db.insert(syncLogs).values(log).returning();
    return result[0];
  }

  async getCoachByEmail(email: string): Promise<Coach | undefined> {
    const result = await this.db
      .select()
      .from(coaches)
      .where(eq(coaches.email, email.toLowerCase()));
    return result[0];
  }

  async upsertCoach(coach: InsertCoach, source: string = 'manual'): Promise<{ status: 'added' | 'updated' | 'unchanged' | 'movement_detected'; coach: Coach; movementAlertId?: string }> {
    // First try to find existing by email
    let existing = coach.email ? await this.getCoachByEmail(coach.email) : undefined;
    
    // If no email match, try to find by first_name + last_name (detect coaching moves)
    if (!existing && coach.firstName && coach.lastName) {
      const nameMatches = await this.db.select()
        .from(coaches)
        .where(and(
          ilike(coaches.firstName, coach.firstName),
          ilike(coaches.lastName, coach.lastName),
          or(eq(coaches.isArchived, false), sql`is_archived IS NULL`)
        ))
        .limit(1);
      
      if (nameMatches.length > 0) {
        existing = nameMatches[0];
        console.log(`[Upsert] Found existing coach by name: ${coach.firstName} ${coach.lastName}`);
      }
    }
    
    if (!existing) {
      const result = await this.db.insert(coaches).values({
        ...coach,
        email: coach.email?.toLowerCase() || null
      }).returning();
      return { status: 'added', coach: result[0] };
    }
    
    // Check for school change - this is a movement alert, NOT an auto-update
    const existingSchool = existing.schoolName?.toLowerCase().trim() || '';
    const incomingSchool = coach.schoolName?.toLowerCase().trim() || '';
    
    if (existingSchool && incomingSchool && existingSchool !== incomingSchool) {
      // Create movement alert instead of auto-updating
      const coachName = `${existing.firstName} ${existing.lastName}`;
      const alert = await this.createMovementAlert({
        coachId: existing.id,
        coachName,
        databaseSchool: existing.schoolName,
        incomingSchool: coach.schoolName,
        source,
      });
      
      // Update other fields EXCEPT school (use smart merge)
      const updateData = { ...coach };
      delete (updateData as any).schoolName;
      
      // Smart merge non-school fields (never overwrite with empty)
      await this.smartMergeCoach(existing, updateData, source);
      
      return { status: 'movement_detected', coach: existing, movementAlertId: alert.id };
    }
    
    // No school change - use smart merge for other fields
    const hasNonSchoolChanges = 
      existing.firstName !== coach.firstName ||
      existing.lastName !== coach.lastName ||
      existing.phone !== coach.phone ||
      existing.positionTitle !== coach.positionTitle ||
      existing.divisionLevel !== coach.divisionLevel ||
      existing.state !== coach.state ||
      existing.socialMedia !== coach.socialMedia;
    
    if (hasNonSchoolChanges) {
      // Smart merge: never overwrite existing data with empty values
      await this.smartMergeCoach(existing, coach, source);
      const updated = await this.getCoach(existing.id);
      return { status: 'updated', coach: updated! };
    }
    
    return { status: 'unchanged', coach: existing };
  }

  async getOpportunityAlerts(filters?: { type?: string; activeOnly?: boolean }): Promise<OpportunityAlert[]> {
    const conditions: any[] = [];
    
    if (filters?.activeOnly !== false) {
      conditions.push(eq(opportunityAlerts.isActive, true));
    }
    
    if (filters?.type && filters.type !== "all") {
      conditions.push(eq(opportunityAlerts.alertType, filters.type));
    }
    
    let query = this.db.select().from(opportunityAlerts);
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    const result = await query.orderBy(desc(opportunityAlerts.isFeatured), desc(opportunityAlerts.createdAt));
    return result;
  }

  async getOpportunityAlert(id: string): Promise<OpportunityAlert | undefined> {
    const result = await this.db
      .select()
      .from(opportunityAlerts)
      .where(eq(opportunityAlerts.id, id));
    return result[0];
  }

  async createOpportunityAlert(alert: InsertOpportunityAlert): Promise<OpportunityAlert> {
    const result = await this.db.insert(opportunityAlerts).values(alert).returning();
    return result[0];
  }

  async updateOpportunityAlert(id: string, alert: Partial<InsertOpportunityAlert>): Promise<OpportunityAlert | undefined> {
    const result = await this.db
      .update(opportunityAlerts)
      .set(alert)
      .where(eq(opportunityAlerts.id, id))
      .returning();
    return result[0];
  }

  async deleteOpportunityAlert(id: string): Promise<boolean> {
    const result = await this.db
      .delete(opportunityAlerts)
      .where(eq(opportunityAlerts.id, id))
      .returning();
    return result.length > 0;
  }

  async getSchoolNames(): Promise<string[]> {
    const result = await this.db
      .selectDistinct({ schoolName: coaches.schoolName })
      .from(coaches)
      .where(sql`${coaches.schoolName} IS NOT NULL`);
    return result.map(r => r.schoolName).filter(Boolean) as string[];
  }

  async upsertSchool(data: {
    name: string;
    nickname?: string;
    conference?: string;
    division?: string;
    levelOfPlay?: string;
    colors?: string;
    address?: string;
    website?: string;
    facebook?: string;
    twitter?: string;
    instagram?: string;
    gameDayPhone?: string;
    officePhone?: string;
    stadiumName?: string;
    fieldSurface?: string;
    capacity?: string;
  }): Promise<School & { isNew: boolean }> {
    const [existing] = await this.db
      .select()
      .from(schools)
      .where(eq(schools.name, data.name))
      .limit(1);

    if (existing) {
      await this.db
        .update(schools)
        .set({
          ...data,
          lastSyncedAt: new Date(),
        })
        .where(eq(schools.id, existing.id));
      return { ...existing, ...data, isNew: false };
    } else {
      const [newSchool] = await this.db
        .insert(schools)
        .values({
          ...data,
          isActive: true,
          lastSyncedAt: new Date(),
        })
        .returning();
      return { ...newSchool, isNew: true };
    }
  }

  async getSchoolByName(name: string): Promise<{ school: School; coachCount: number } | null> {
    const [school] = await this.db
      .select()
      .from(schools)
      .where(eq(schools.name, name))
      .limit(1);

    if (!school) {
      return null;
    }

    const coachResult = await this.db
      .select({ count: count() })
      .from(coaches)
      .where(eq(coaches.schoolName, name));

    return {
      school,
      coachCount: coachResult[0]?.count || 0,
    };
  }

  async coachExistsByEmail(email: string): Promise<boolean> {
    const [found] = await this.db
      .select({ id: coaches.id })
      .from(coaches)
      .where(eq(coaches.email, email))
      .limit(1);
    return !!found;
  }

  async schoolExistsByName(name: string): Promise<boolean> {
    const [found] = await this.db
      .select({ id: schools.id })
      .from(schools)
      .where(eq(schools.name, name))
      .limit(1);
    return !!found;
  }

  async getDashboardLayout(userId: string): Promise<DashboardLayout | undefined> {
    const result = await this.db
      .select()
      .from(dashboardLayouts)
      .where(eq(dashboardLayouts.userId, userId));
    return result[0];
  }

  async saveDashboardLayout(userId: string, widgetOrder: string[], hiddenWidgets?: string[]): Promise<DashboardLayout> {
    const existing = await this.getDashboardLayout(userId);
    
    if (existing) {
      const result = await this.db
        .update(dashboardLayouts)
        .set({ 
          widgetOrder, 
          hiddenWidgets: hiddenWidgets || [],
          updatedAt: new Date()
        })
        .where(eq(dashboardLayouts.userId, userId))
        .returning();
      return result[0];
    } else {
      const result = await this.db
        .insert(dashboardLayouts)
        .values({ 
          userId, 
          widgetOrder, 
          hiddenWidgets: hiddenWidgets || [] 
        })
        .returning();
      return result[0];
    }
  }

  async findSchoolByName(name: string): Promise<School | undefined> {
    const result = await this.db
      .select()
      .from(schools)
      .where(ilike(schools.name, name));
    return result[0];
  }

  async createSchool(data: InsertSchool): Promise<School> {
    const result = await this.db.insert(schools).values(data).returning();
    return result[0];
  }

  async findStaffContactByEmail(email: string, schoolName: string): Promise<StaffContact | undefined> {
    const result = await this.db
      .select()
      .from(staffContacts)
      .where(and(
        eq(staffContacts.email, email.toLowerCase()),
        ilike(staffContacts.schoolName, schoolName)
      ));
    return result[0];
  }

  async createStaffContact(data: InsertStaffContact): Promise<StaffContact> {
    const result = await this.db.insert(staffContacts).values(data).returning();
    return result[0];
  }

  async updateStaffContact(id: string, data: Partial<InsertStaffContact>): Promise<StaffContact | undefined> {
    const result = await this.db
      .update(staffContacts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(staffContacts.id, id))
      .returning();
    return result[0];
  }

  async getStaffContacts(schoolName?: string): Promise<StaffContact[]> {
    if (schoolName) {
      return await this.db
        .select()
        .from(staffContacts)
        .where(ilike(staffContacts.schoolName, `%${schoolName}%`))
        .orderBy(desc(staffContacts.createdAt));
    }
    return await this.db.select().from(staffContacts).orderBy(desc(staffContacts.createdAt));
  }

  async clearStaffContactsBySchool(schoolName: string): Promise<number> {
    const result = await this.db
      .delete(staffContacts)
      .where(ilike(staffContacts.schoolName, schoolName))
      .returning();
    return result.length;
  }

  async bulkUpsertStaffContacts(contacts: InsertStaffContact[], schoolName: string, source: string): Promise<{ added: number; updated: number; errors: number }> {
    const results = { added: 0, updated: 0, errors: 0 };
    
    for (const contact of contacts) {
      try {
        const existing = contact.email 
          ? await this.findStaffContactByEmail(contact.email, schoolName)
          : null;
        
        if (existing) {
          await this.updateStaffContact(existing.id, {
            ...contact,
            source,
            lastSyncedAt: new Date()
          });
          results.updated++;
        } else {
          await this.createStaffContact({
            ...contact,
            schoolName,
            source,
            lastSyncedAt: new Date()
          });
          results.added++;
        }
      } catch (err) {
        results.errors++;
      }
    }
    
    return results;
  }

  async recordCoachMovement(data: InsertCoachMovement): Promise<CoachMovement> {
    const [movement] = await this.db.insert(coachMovements).values(data).returning();
    return movement;
  }

  async getRecentMovements(limit: number = 20): Promise<CoachMovement[]> {
    return await this.db
      .select()
      .from(coachMovements)
      .orderBy(desc(coachMovements.movementDate))
      .limit(limit);
  }

  async getMovementsByCoach(coachId: string): Promise<CoachMovement[]> {
    return await this.db
      .select()
      .from(coachMovements)
      .where(eq(coachMovements.coachId, coachId))
      .orderBy(desc(coachMovements.movementDate));
  }

  async syncStaffToCoaches(schoolName: string, division?: string): Promise<{ added: number; updated: number; movements: number }> {
    // Clean the school name first to ensure consistent data
    const cleanedSchoolName = this.cleanSchoolName(schoolName);
    const staffList = await this.getStaffContacts(schoolName);
    const results = { added: 0, updated: 0, movements: 0 };

    // Look up school's division from the schools table
    // Try multiple matching strategies: cleaned name, original name, and fuzzy match
    let schoolDivision = division || 'Unknown';
    try {
      // First try exact match with cleaned name
      let [schoolRecord] = await this.db
        .select()
        .from(schools)
        .where(eq(schools.name, cleanedSchoolName))
        .limit(1);
      
      // If not found, try original name
      if (!schoolRecord) {
        [schoolRecord] = await this.db
          .select()
          .from(schools)
          .where(eq(schools.name, schoolName))
          .limit(1);
      }
      
      // If still not found, try case-insensitive partial match
      if (!schoolRecord) {
        [schoolRecord] = await this.db
          .select()
          .from(schools)
          .where(sql`LOWER(${schools.name}) LIKE LOWER(${'%' + cleanedSchoolName + '%'})`)
          .limit(1);
      }
      
      if (schoolRecord?.division) {
        schoolDivision = schoolRecord.division;
        console.log(`[Sync] Found school ${schoolRecord.name} with division: ${schoolDivision}`);
      }
    } catch (err) {
      console.log('[Sync] Could not look up school division, using default');
    }

    for (const staff of staffList) {
      // Allow coaches without email - use name + school to find existing
      const nameParts = staff.name.split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      // Combine title with assignments for full position title
      const positionTitle = staff.assignments 
        ? `${staff.title || 'Staff'} - ${staff.assignments}`
        : (staff.title || 'Staff');
      
      // Try to find existing coach by email first, then by name+school+title
      let existingCoach = null;
      if (staff.email) {
        existingCoach = await this.getCoachByEmail(staff.email);
      }
      if (!existingCoach && firstName && lastName) {
        // Try to find by name, school, and position title for more accurate matching
        // Use case-insensitive matching for all fields
        const [byNameAndTitle] = await this.db
          .select()
          .from(coaches)
          .where(
            and(
              sql`LOWER(TRIM(${coaches.firstName})) = LOWER(TRIM(${firstName}))`,
              sql`LOWER(TRIM(${coaches.lastName})) = LOWER(TRIM(${lastName}))`,
              eq(coaches.schoolName, cleanedSchoolName),
              sql`LOWER(TRIM(${coaches.positionTitle})) = LOWER(TRIM(${positionTitle}))`
            )
          )
          .limit(1);
        if (byNameAndTitle) {
          existingCoach = byNameAndTitle;
        } else {
          // Fallback: just name + school (less strict)
          const [byName] = await this.db
            .select()
            .from(coaches)
            .where(
              and(
                sql`LOWER(TRIM(${coaches.firstName})) = LOWER(TRIM(${firstName}))`,
                sql`LOWER(TRIM(${coaches.lastName})) = LOWER(TRIM(${lastName}))`,
                eq(coaches.schoolName, cleanedSchoolName)
              )
            )
            .limit(1);
          existingCoach = byName || null;
        }
      }
      
      if (existingCoach) {
        const existingCleanSchool = this.cleanSchoolName(existingCoach.schoolName);
        const schoolChanged = existingCleanSchool !== cleanedSchoolName;
        const positionChanged = existingCoach.positionTitle !== positionTitle;
        
        if (schoolChanged || positionChanged) {
          const movement = await this.recordCoachMovement({
            coachId: existingCoach.id,
            coachName: `${existingCoach.firstName} ${existingCoach.lastName}`,
            fromSchool: existingCleanSchool || existingCoach.schoolName,
            toSchool: cleanedSchoolName,
            fromPosition: existingCoach.positionTitle,
            toPosition: positionTitle,
            movementType: schoolChanged ? 'transfer' : 'promotion',
            source: 'greenbook',
          });
          await this.notifyUsersOfCoachMovement(existingCoach.id, movement);
          results.movements++;
        }
        
        await this.updateCoach(existingCoach.id, {
          firstName,
          lastName,
          schoolName: cleanedSchoolName,
          positionTitle,
          divisionLevel: schoolDivision,
          phone: staff.phone || staff.cell || existingCoach.phone,
          socialMedia: staff.twitter || existingCoach.socialMedia,
        });
        results.updated++;
      } else {
        // Create new coach - email and phone are now optional
        await this.createCoach({
          firstName,
          lastName,
          email: staff.email || null,
          phone: staff.phone || staff.cell || null,
          schoolName: cleanedSchoolName,
          positionTitle,
          divisionLevel: schoolDivision,
          socialMedia: staff.twitter || null,
        });
        results.added++;
      }
    }
    
    return results;
  }

  async getMovementsBySchool(schoolName: string): Promise<CoachMovement[]> {
    return await this.db
      .select()
      .from(coachMovements)
      .where(
        or(
          eq(coachMovements.fromSchool, schoolName),
          eq(coachMovements.toSchool, schoolName)
        )
      )
      .orderBy(desc(coachMovements.movementDate));
  }

  async createNotification(data: InsertUserNotification): Promise<UserNotification> {
    const [notification] = await this.db.insert(userNotifications).values(data).returning();
    return notification;
  }

  async getUserNotifications(userId: string, unreadOnly: boolean = false): Promise<UserNotification[]> {
    if (unreadOnly) {
      return await this.db
        .select()
        .from(userNotifications)
        .where(
          and(
            eq(userNotifications.userId, userId),
            eq(userNotifications.isRead, false)
          )
        )
        .orderBy(desc(userNotifications.createdAt))
        .limit(50);
    }
    
    return await this.db
      .select()
      .from(userNotifications)
      .where(eq(userNotifications.userId, userId))
      .orderBy(desc(userNotifications.createdAt))
      .limit(50);
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    await this.db
      .update(userNotifications)
      .set({ isRead: true })
      .where(eq(userNotifications.id, notificationId));
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await this.db
      .update(userNotifications)
      .set({ isRead: true })
      .where(eq(userNotifications.userId, userId));
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const [result] = await this.db
      .select({ count: count() })
      .from(userNotifications)
      .where(
        and(
          eq(userNotifications.userId, userId),
          eq(userNotifications.isRead, false)
        )
      );
    return result?.count || 0;
  }

  async notifyUsersOfCoachMovement(coachId: string, movement: CoachMovement): Promise<number> {
    const savedByUsers = await this.db
      .select({ userId: savedCoaches.userId })
      .from(savedCoaches)
      .where(eq(savedCoaches.coachId, coachId));
    
    for (const { userId } of savedByUsers) {
      await this.createNotification({
        userId,
        type: 'coach_movement',
        title: `${movement.coachName} has moved!`,
        message: `${movement.coachName} moved from ${movement.fromSchool || 'Unknown'} to ${movement.toSchool || 'Unknown'}`,
        relatedCoachId: coachId,
        relatedMovementId: movement.id,
      });
    }
    
    return savedByUsers.length;
  }

  // Helper to clean school names
  private cleanSchoolName(name: string | null | undefined): string {
    if (!name) return '';
    const stopWords = ['Nickname', 'Level Of Play', 'Conference', 'Colors', 'NCAA', 'NAIA', 'Address'];
    let cleaned = name;
    for (const word of stopWords) {
      const idx = cleaned.indexOf(word);
      if (idx > 0) {
        cleaned = cleaned.substring(0, idx).trim();
      }
    }
    return cleaned;
  }

  // Update coaches with polluted school names to use clean name
  async cleanupCoachSchoolNames(cleanSchoolName: string): Promise<number> {
    // Update coaches where schoolName starts with the clean name but has extra text
    const result = await this.db
      .update(coaches)
      .set({ schoolName: cleanSchoolName })
      .where(
        and(
          ilike(coaches.schoolName, `${cleanSchoolName}%`),
          sql`length(${coaches.schoolName}) > ${cleanSchoolName.length}`
        )
      );
    
    return 0; // Drizzle doesn't return affected rows count easily
  }

  // Cleanup all polluted school and coach names in database
  async cleanupAllSchoolNames(): Promise<{ schoolsFixed: number; coachesFixed: number }> {
    const stopWords = ['Nickname', 'Level Of Play', 'Conference', 'Colors', 'NCAA', 'NAIA', 'Address'];
    
    // Get all schools
    const allSchools = await this.db.select().from(schools);
    let schoolsFixed = 0;
    
    for (const school of allSchools) {
      let cleanName = school.name;
      let needsUpdate = false;
      
      for (const word of stopWords) {
        const idx = cleanName.indexOf(word);
        if (idx > 0) {
          cleanName = cleanName.substring(0, idx).trim();
          needsUpdate = true;
        }
      }
      
      if (needsUpdate) {
        await this.db.update(schools)
          .set({ name: cleanName })
          .where(eq(schools.id, school.id));
        schoolsFixed++;
      }
    }
    
    // Get all coaches and fix their school names
    const allCoaches = await this.db.select().from(coaches);
    let coachesFixed = 0;
    
    for (const coach of allCoaches) {
      if (!coach.schoolName) continue;
      
      let cleanName = coach.schoolName;
      let needsUpdate = false;
      
      for (const word of stopWords) {
        const idx = cleanName.indexOf(word);
        if (idx > 0) {
          cleanName = cleanName.substring(0, idx).trim();
          needsUpdate = true;
        }
      }
      
      if (needsUpdate) {
        await this.db.update(coaches)
          .set({ schoolName: cleanName })
          .where(eq(coaches.id, coach.id));
        coachesFixed++;
      }
    }
    
    return { schoolsFixed, coachesFixed };
  }

  // User Profile methods
  async getUserProfile(userId: string): Promise<UserProfile | undefined> {
    const result = await this.db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
    return result[0];
  }

  async createUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    const result = await this.db.insert(userProfiles).values(profile).returning();
    return result[0];
  }

  async updateUserProfile(userId: string, updates: Partial<InsertUserProfile>): Promise<UserProfile | undefined> {
    const result = await this.db.update(userProfiles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userProfiles.userId, userId))
      .returning();
    return result[0];
  }

  // School Position Needs methods
  async getSchoolPositionNeeds(filters?: { position?: string; division?: string; needLevel?: string }): Promise<SchoolPositionNeed[]> {
    const conditions: any[] = [eq(schoolPositionNeeds.isActive, true)];
    
    if (filters?.position) {
      conditions.push(eq(schoolPositionNeeds.position, filters.position));
    }
    if (filters?.division) {
      conditions.push(ilike(schoolPositionNeeds.division, `%${filters.division}%`));
    }
    if (filters?.needLevel) {
      conditions.push(eq(schoolPositionNeeds.needLevel, filters.needLevel));
    }
    
    return this.db.select()
      .from(schoolPositionNeeds)
      .where(and(...conditions))
      .orderBy(desc(schoolPositionNeeds.createdAt));
  }

  async getSchoolPositionNeed(id: string): Promise<SchoolPositionNeed | undefined> {
    const result = await this.db.select().from(schoolPositionNeeds).where(eq(schoolPositionNeeds.id, id)).limit(1);
    return result[0];
  }

  async createSchoolPositionNeed(need: InsertSchoolPositionNeed): Promise<SchoolPositionNeed> {
    const result = await this.db.insert(schoolPositionNeeds).values(need).returning();
    return result[0];
  }

  async updateSchoolPositionNeed(id: string, updates: Partial<InsertSchoolPositionNeed>): Promise<SchoolPositionNeed | undefined> {
    const result = await this.db.update(schoolPositionNeeds)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(schoolPositionNeeds.id, id))
      .returning();
    return result[0];
  }

  async deleteSchoolPositionNeed(id: string): Promise<boolean> {
    const result = await this.db.delete(schoolPositionNeeds).where(eq(schoolPositionNeeds.id, id)).returning();
    return result.length > 0;
  }

  async getPositionNeedsStats(): Promise<{ bySource: { source: string; count: number }[]; byLevel: { level: string; count: number }[]; total: number; verified: number; aiExtracted: number }> {
    const allNeeds = await this.db.select().from(schoolPositionNeeds).where(eq(schoolPositionNeeds.isActive, true));
    
    const bySource: Record<string, number> = {};
    const byLevel: Record<string, number> = {};
    let verified = 0;
    let aiExtracted = 0;
    
    for (const need of allNeeds) {
      const source = need.source || 'manual';
      bySource[source] = (bySource[source] || 0) + 1;
      
      const level = need.needLevel || 'medium';
      byLevel[level] = (byLevel[level] || 0) + 1;
      
      if (need.verified) verified++;
      if (need.aiExtracted) aiExtracted++;
    }
    
    return {
      bySource: Object.entries(bySource).map(([source, count]) => ({ source, count })),
      byLevel: Object.entries(byLevel).map(([level, count]) => ({ level, count })),
      total: allNeeds.length,
      verified,
      aiExtracted,
    };
  }

  // Opportunity Matches methods
  async getOpportunityMatches(userId: string): Promise<OpportunityMatch[]> {
    return this.db.select()
      .from(opportunityMatches)
      .where(eq(opportunityMatches.userId, userId))
      .orderBy(desc(opportunityMatches.fitScore));
  }

  async getOpportunityMatch(id: string): Promise<OpportunityMatch | undefined> {
    const result = await this.db.select().from(opportunityMatches).where(eq(opportunityMatches.id, id)).limit(1);
    return result[0];
  }

  async createOpportunityMatch(match: InsertOpportunityMatch): Promise<OpportunityMatch> {
    const result = await this.db.insert(opportunityMatches).values(match).returning();
    return result[0];
  }

  async updateOpportunityMatch(id: string, updates: Partial<InsertOpportunityMatch>): Promise<OpportunityMatch | undefined> {
    const result = await this.db.update(opportunityMatches)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(opportunityMatches.id, id))
      .returning();
    return result[0];
  }

  async deleteOpportunityMatchesForUser(userId: string): Promise<number> {
    const result = await this.db.delete(opportunityMatches).where(eq(opportunityMatches.userId, userId)).returning();
    return result.length;
  }

  // Coach Interactions (CRM) methods
  async getCoachInteractions(coachId: string, userId: string): Promise<CoachInteraction[]> {
    return this.db.select()
      .from(coachInteractions)
      .where(and(
        eq(coachInteractions.coachId, coachId),
        eq(coachInteractions.userId, userId)
      ))
      .orderBy(desc(coachInteractions.contactedAt));
  }

  async getCoachInteractionsForUser(userId: string, limit: number = 50): Promise<any[]> {
    const interactions = await this.db.select()
      .from(coachInteractions)
      .where(eq(coachInteractions.userId, userId))
      .orderBy(desc(coachInteractions.contactedAt))
      .limit(limit);
    
    // Join with coach data
    const results = [];
    for (const i of interactions) {
      const coach = await this.getCoach(i.coachId);
      results.push({
        ...i,
        coach: coach ? { 
          id: coach.id, 
          firstName: coach.firstName, 
          lastName: coach.lastName,
          schoolName: coach.schoolName,
          positionTitle: coach.positionTitle
        } : null
      });
    }
    return results;
  }

  async createCoachInteraction(interaction: { coachId: string; userId: string; actionType: string; notes?: string; contactedAt?: Date }): Promise<CoachInteraction> {
    const result = await this.db.insert(coachInteractions).values({
      coachId: interaction.coachId,
      userId: interaction.userId,
      actionType: interaction.actionType,
      notes: interaction.notes || null,
      contactedAt: interaction.contactedAt || new Date(),
    }).returning();
    return result[0];
  }

  async getLastContactForCoach(coachId: string, userId: string): Promise<Date | null> {
    const result = await this.db.select({ contactedAt: coachInteractions.contactedAt })
      .from(coachInteractions)
      .where(and(
        eq(coachInteractions.coachId, coachId),
        eq(coachInteractions.userId, userId)
      ))
      .orderBy(desc(coachInteractions.contactedAt))
      .limit(1);
    return result[0]?.contactedAt || null;
  }

  async getInteractionCountForCoach(coachId: string, userId: string): Promise<number> {
    const result = await this.db.select({ count: count() })
      .from(coachInteractions)
      .where(and(
        eq(coachInteractions.coachId, coachId),
        eq(coachInteractions.userId, userId)
      ));
    return result[0]?.count || 0;
  }

  // Starred Coaches methods
  async getStarredCoaches(userId: string): Promise<string[]> {
    const result = await this.db.select({ coachId: starredCoaches.coachId })
      .from(starredCoaches)
      .where(eq(starredCoaches.userId, userId));
    return result.map(r => r.coachId);
  }

  async isCoachStarred(coachId: string, userId: string): Promise<boolean> {
    const result = await this.db.select()
      .from(starredCoaches)
      .where(and(
        eq(starredCoaches.coachId, coachId),
        eq(starredCoaches.userId, userId)
      ))
      .limit(1);
    return result.length > 0;
  }

  async starCoach(coachId: string, userId: string): Promise<StarredCoach> {
    const result = await this.db.insert(starredCoaches).values({
      coachId,
      userId,
    }).returning();
    return result[0];
  }

  async unstarCoach(coachId: string, userId: string): Promise<boolean> {
    const result = await this.db.delete(starredCoaches)
      .where(and(
        eq(starredCoaches.coachId, coachId),
        eq(starredCoaches.userId, userId)
      ))
      .returning();
    return result.length > 0;
  }

  // Coach Tasks/Reminders methods
  async getCoachTasks(userId: string): Promise<any[]> {
    const tasks = await this.db.select()
      .from(coachTasks)
      .where(eq(coachTasks.userId, userId))
      .orderBy(asc(coachTasks.reminderDate));
    
    // Join with coach data
    const results = [];
    for (const task of tasks) {
      const coach = await this.getCoach(task.coachId);
      results.push({
        ...task,
        coach: coach ? { id: coach.id, firstName: coach.firstName, lastName: coach.lastName, schoolName: coach.schoolName } : null
      });
    }
    return results;
  }

  async getCoachTasksForAdmin(): Promise<any[]> {
    const tasks = await this.db.select()
      .from(coachTasks)
      .orderBy(asc(coachTasks.reminderDate));
    
    // Join with coach and user data
    const results = [];
    for (const task of tasks) {
      const coach = await this.getCoach(task.coachId);
      const user = await this.getUser(task.userId);
      results.push({
        ...task,
        coach: coach ? { id: coach.id, firstName: coach.firstName, lastName: coach.lastName, schoolName: coach.schoolName } : null,
        user: user ? { id: user.id, name: user.name, email: user.email } : null
      });
    }
    return results;
  }

  async createCoachTask(task: { coachId: string; userId: string; taskText: string; reminderDate: Date }): Promise<any> {
    const result = await this.db.insert(coachTasks).values({
      coachId: task.coachId,
      userId: task.userId,
      taskText: task.taskText,
      reminderDate: task.reminderDate,
    }).returning();
    return result[0];
  }

  async updateCoachTask(taskId: string, userId: string, updates: { completed?: boolean; taskText?: string; reminderDate?: Date }): Promise<any> {
    const updateData: any = {};
    if (updates.completed !== undefined) {
      updateData.completed = updates.completed;
      updateData.completedAt = updates.completed ? new Date() : null;
    }
    if (updates.taskText !== undefined) updateData.taskText = updates.taskText;
    if (updates.reminderDate !== undefined) updateData.reminderDate = updates.reminderDate;
    
    const result = await this.db.update(coachTasks)
      .set(updateData)
      .where(and(
        eq(coachTasks.id, taskId),
        eq(coachTasks.userId, userId)
      ))
      .returning();
    return result[0];
  }

  async deleteCoachTask(taskId: string, userId: string): Promise<boolean> {
    const result = await this.db.delete(coachTasks)
      .where(and(
        eq(coachTasks.id, taskId),
        eq(coachTasks.userId, userId)
      ))
      .returning();
    return result.length > 0;
  }

  // Pending Coach Updates (Movement Detection)
  async getPendingCoachUpdates(status?: string): Promise<any[]> {
    const conditions: any[] = [];
    if (status) {
      conditions.push(eq(pendingCoachUpdates.status, status));
    }
    
    const updates = await this.db.select()
      .from(pendingCoachUpdates)
      .leftJoin(coaches, eq(pendingCoachUpdates.coachId, coaches.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(pendingCoachUpdates.detectedAt));
    
    return updates.map(row => ({
      ...row.pending_coach_updates,
      coach: row.coaches
    }));
  }

  async getPendingCoachUpdate(id: string): Promise<any> {
    const result = await this.db.select()
      .from(pendingCoachUpdates)
      .leftJoin(coaches, eq(pendingCoachUpdates.coachId, coaches.id))
      .where(eq(pendingCoachUpdates.id, id))
      .limit(1);
    
    if (result.length === 0) return undefined;
    return {
      ...result[0].pending_coach_updates,
      coach: result[0].coaches
    };
  }

  async createPendingCoachUpdate(update: { 
    coachId: string; 
    detectedSchool?: string; 
    detectedPosition?: string; 
    previousSchool?: string; 
    previousPosition?: string; 
    source: string; 
    sourceUrl?: string; 
    sourceText?: string; 
    confidenceScore?: number 
  }): Promise<any> {
    const result = await this.db.insert(pendingCoachUpdates).values({
      coachId: update.coachId,
      detectedSchool: update.detectedSchool,
      detectedPosition: update.detectedPosition,
      previousSchool: update.previousSchool,
      previousPosition: update.previousPosition,
      source: update.source,
      sourceUrl: update.sourceUrl,
      sourceText: update.sourceText,
      confidenceScore: update.confidenceScore || 0.5,
    }).returning();
    
    // Mark coach as movement_detected
    await this.updateCoachVerificationStatus(update.coachId, 'movement_detected');
    
    return result[0];
  }

  async reviewPendingCoachUpdate(id: string, status: 'approved' | 'dismissed', reviewedBy: string): Promise<any> {
    const update = await this.getPendingCoachUpdate(id);
    if (!update) return undefined;

    const result = await this.db.update(pendingCoachUpdates)
      .set({
        status,
        reviewedBy,
        reviewedAt: new Date(),
      })
      .where(eq(pendingCoachUpdates.id, id))
      .returning();

    if (status === 'approved' && result[0]) {
      // Update the coach's school and position
      const coachUpdate: any = {};
      if (update.detectedSchool) coachUpdate.schoolName = update.detectedSchool;
      if (update.detectedPosition) coachUpdate.positionTitle = update.detectedPosition;
      coachUpdate.updatedAt = new Date();
      
      await this.db.update(coaches)
        .set(coachUpdate)
        .where(eq(coaches.id, update.coachId));
      
      // Mark coach as verified
      await this.updateCoachVerificationStatus(update.coachId, 'verified');
    } else if (status === 'dismissed') {
      // Check if there are other pending updates for this coach
      const otherPending = await this.db.select()
        .from(pendingCoachUpdates)
        .where(and(
          eq(pendingCoachUpdates.coachId, update.coachId),
          eq(pendingCoachUpdates.status, 'pending')
        ));
      
      // If no other pending updates, mark as unverified
      if (otherPending.length === 0) {
        await this.updateCoachVerificationStatus(update.coachId, 'unverified');
      }
    }

    return result[0];
  }

  async getCoachesWithTwitter(): Promise<any[]> {
    return this.db.select()
      .from(coaches)
      .where(and(
        or(
          sql`${coaches.twitter} IS NOT NULL AND ${coaches.twitter} != ''`,
          sql`${coaches.socialMedia} IS NOT NULL AND ${coaches.socialMedia} != ''`
        ),
        or(
          eq(coaches.isArchived, false),
          isNull(coaches.isArchived)
        )
      ));
  }

  async updateCoachVerificationStatus(coachId: string, status: 'verified' | 'unverified' | 'movement_detected'): Promise<any> {
    const updateData: any = {
      verificationStatus: status,
      updatedAt: new Date(),
    };
    
    if (status === 'verified') {
      updateData.lastVerifiedAt = new Date();
    }
    
    const result = await this.db.update(coaches)
      .set(updateData)
      .where(eq(coaches.id, coachId))
      .returning();
    
    return result[0];
  }

  // Pending Field Updates (Smart Merge Conflicts)
  async getPendingFieldUpdates(status?: string): Promise<PendingFieldUpdate[]> {
    if (status) {
      return this.db.select().from(pendingFieldUpdates)
        .where(eq(pendingFieldUpdates.status, status))
        .orderBy(desc(pendingFieldUpdates.createdAt));
    }
    return this.db.select().from(pendingFieldUpdates)
      .orderBy(desc(pendingFieldUpdates.createdAt));
  }

  async getPendingFieldUpdatesByCoach(coachId: string): Promise<PendingFieldUpdate[]> {
    return this.db.select().from(pendingFieldUpdates)
      .where(eq(pendingFieldUpdates.coachId, coachId))
      .orderBy(desc(pendingFieldUpdates.createdAt));
  }

  async createPendingFieldUpdate(update: InsertPendingFieldUpdate): Promise<PendingFieldUpdate> {
    const result = await this.db.insert(pendingFieldUpdates).values(update).returning();
    return result[0];
  }

  async resolvePendingFieldUpdate(id: string, action: 'approved' | 'rejected', resolvedBy: string): Promise<PendingFieldUpdate | undefined> {
    const update = await this.db.select().from(pendingFieldUpdates).where(eq(pendingFieldUpdates.id, id));
    if (!update[0]) return undefined;

    const result = await this.db.update(pendingFieldUpdates)
      .set({
        status: action,
        resolvedBy,
        resolvedAt: new Date(),
      })
      .where(eq(pendingFieldUpdates.id, id))
      .returning();

    if (action === 'approved' && result[0]) {
      const fieldUpdate: any = {};
      fieldUpdate[result[0].fieldName] = result[0].incomingValue;
      fieldUpdate.updatedAt = new Date();
      
      await this.db.update(coaches)
        .set(fieldUpdate)
        .where(eq(coaches.id, result[0].coachId));
    }

    return result[0];
  }

  async bulkResolvePendingFieldUpdates(ids: string[], action: 'approved' | 'rejected', resolvedBy: string): Promise<number> {
    let count = 0;
    for (const id of ids) {
      const result = await this.resolvePendingFieldUpdate(id, action, resolvedBy);
      if (result) count++;
    }
    return count;
  }

  // Admin Board Coaches
  async getAdminBoardCoaches(): Promise<any[]> {
    const result = await this.db.select()
      .from(adminBoardCoaches)
      .orderBy(desc(adminBoardCoaches.addedAt));
    
    const withCoaches = await Promise.all(result.map(async (item) => {
      const coach = await this.getCoach(item.coachId);
      return { ...item, coach };
    }));
    
    return withCoaches;
  }

  async getAdminBoardCoach(coachId: string): Promise<AdminBoardCoach | undefined> {
    const result = await this.db.select().from(adminBoardCoaches)
      .where(eq(adminBoardCoaches.coachId, coachId));
    return result[0];
  }

  async addToAdminBoard(coachId: string, data?: Partial<InsertAdminBoardCoach>): Promise<AdminBoardCoach> {
    const existing = await this.getAdminBoardCoach(coachId);
    if (existing) return existing;
    
    const result = await this.db.insert(adminBoardCoaches).values({
      coachId,
      ...data,
    }).returning();
    return result[0];
  }

  async updateAdminBoardCoach(coachId: string, data: Partial<InsertAdminBoardCoach>): Promise<AdminBoardCoach | undefined> {
    const result = await this.db.update(adminBoardCoaches)
      .set(data)
      .where(eq(adminBoardCoaches.coachId, coachId))
      .returning();
    return result[0];
  }

  async removeFromAdminBoard(coachId: string): Promise<boolean> {
    const result = await this.db.delete(adminBoardCoaches)
      .where(eq(adminBoardCoaches.coachId, coachId));
    return true;
  }

  // Admin Coach-User Links
  async getLinkedUsers(coachId: string): Promise<any[]> {
    const links = await this.db.select().from(adminCoachUserLinks)
      .where(eq(adminCoachUserLinks.coachId, coachId))
      .orderBy(desc(adminCoachUserLinks.linkedAt));
    
    const withUsers = await Promise.all(links.map(async (link) => {
      const user = await this.getUser(link.userId);
      return { ...link, user };
    }));
    
    return withUsers;
  }

  async linkUserToCoach(coachId: string, userId: string, linkedBy?: string, notes?: string): Promise<AdminCoachUserLink> {
    const result = await this.db.insert(adminCoachUserLinks).values({
      coachId,
      userId,
      linkedBy: linkedBy || 'admin',
      notes,
    }).returning();
    return result[0];
  }

  async unlinkUserFromCoach(coachId: string, userId: string): Promise<boolean> {
    await this.db.delete(adminCoachUserLinks)
      .where(and(
        eq(adminCoachUserLinks.coachId, coachId),
        eq(adminCoachUserLinks.userId, userId)
      ));
    return true;
  }

  // Admin Contact Logs
  async getContactLogs(coachId: string): Promise<AdminContactLog[]> {
    return this.db.select().from(adminContactLogs)
      .where(eq(adminContactLogs.coachId, coachId))
      .orderBy(desc(adminContactLogs.contactedAt));
  }

  async logContact(log: InsertAdminContactLog): Promise<AdminContactLog> {
    const result = await this.db.insert(adminContactLogs).values(log).returning();
    
    await this.db.update(adminBoardCoaches)
      .set({ lastContactAt: new Date() })
      .where(eq(adminBoardCoaches.coachId, log.coachId));
    
    return result[0];
  }

  // Smart Merge Helper - checks for conflicts and creates pending updates
  async smartMergeCoach(existingCoach: Coach, incomingData: Partial<InsertCoach>, source: string): Promise<{
    updated: string[];
    protected: string[];
    conflicts: string[];
  }> {
    const result = { updated: [] as string[], protected: [] as string[], conflicts: [] as string[] };
    
    const mergableFields = ['phone', 'email', 'twitter', 'socialMedia', 'positionTitle', 'schoolName', 'conference', 'division'];
    
    for (const field of mergableFields) {
      const currentValue = (existingCoach as any)[field];
      const incomingValue = (incomingData as any)[field];
      
      const currentEmpty = !currentValue || currentValue.trim() === '';
      const incomingEmpty = !incomingValue || incomingValue.trim() === '';
      
      if (!currentEmpty && incomingEmpty) {
        result.protected.push(field);
      } else if (currentEmpty && !incomingEmpty) {
        await this.db.update(coaches)
          .set({ [field]: incomingValue, updatedAt: new Date() })
          .where(eq(coaches.id, existingCoach.id));
        result.updated.push(field);
      } else if (!currentEmpty && !incomingEmpty && currentValue !== incomingValue) {
        await this.createPendingFieldUpdate({
          coachId: existingCoach.id,
          fieldName: field,
          currentValue,
          incomingValue,
          source,
        });
        result.conflicts.push(field);
      }
    }
    
    return result;
  }

  // Movement Alerts (Green Book sync school changes)
  async getMovementAlerts(status?: string): Promise<MovementAlert[]> {
    const conditions: any[] = [];
    if (status) {
      conditions.push(eq(movementAlerts.status, status));
    }
    
    const result = await this.db
      .select()
      .from(movementAlerts)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(movementAlerts.detectedAt));
    
    return result;
  }

  async getMovementAlert(id: string): Promise<MovementAlert | undefined> {
    const result = await this.db
      .select()
      .from(movementAlerts)
      .where(eq(movementAlerts.id, id));
    return result[0];
  }

  async createMovementAlert(alert: InsertMovementAlert): Promise<MovementAlert> {
    const result = await this.db
      .insert(movementAlerts)
      .values(alert)
      .returning();
    return result[0];
  }

  async updateMovementAlert(id: string, updates: Partial<InsertMovementAlert>): Promise<MovementAlert | undefined> {
    const result = await this.db
      .update(movementAlerts)
      .set(updates)
      .where(eq(movementAlerts.id, id))
      .returning();
    return result[0];
  }

  async resolveMovementAlert(id: string, status: 'confirmed' | 'dismissed', resolvedBy: string): Promise<MovementAlert | undefined> {
    const alert = await this.getMovementAlert(id);
    if (!alert) return undefined;

    // If confirmed, update coach school and create history entry
    if (status === 'confirmed' && alert.incomingSchool) {
      const coach = await this.getCoach(alert.coachId);
      if (coach) {
        // Create movement history entry
        await this.createCoachMovementHistory({
          coachId: alert.coachId,
          previousSchool: alert.databaseSchool,
          newSchool: alert.incomingSchool,
          previousPosition: coach.positionTitle,
          newPosition: coach.positionTitle,
          source: alert.source || 'green_book',
        });

        // Update coach's school
        await this.db.update(coaches)
          .set({ schoolName: alert.incomingSchool, updatedAt: new Date() })
          .where(eq(coaches.id, alert.coachId));
      }
    }

    const result = await this.db
      .update(movementAlerts)
      .set({ status, resolvedBy, resolvedAt: new Date() })
      .where(eq(movementAlerts.id, id))
      .returning();
    return result[0];
  }

  async getMovementAlertsCount(): Promise<number> {
    const result = await this.db
      .select({ count: count() })
      .from(movementAlerts)
      .where(eq(movementAlerts.status, 'pending'));
    return Number(result[0]?.count || 0);
  }

  // Coach Movement History
  async getCoachMovementHistory(coachId: string): Promise<CoachMovementHistory[]> {
    const result = await this.db
      .select()
      .from(coachMovementHistory)
      .where(eq(coachMovementHistory.coachId, coachId))
      .orderBy(desc(coachMovementHistory.moveDate));
    return result;
  }

  async createCoachMovementHistory(entry: InsertCoachMovementHistory): Promise<CoachMovementHistory> {
    const result = await this.db
      .insert(coachMovementHistory)
      .values(entry)
      .returning();
    return result[0];
  }

  // Automation API methods (n8n/Apify integration)
  async createPortalEntry(entry: InsertPortalEntry): Promise<PortalEntry> {
    const result = await this.db
      .insert(portalEntries)
      .values(entry)
      .returning();
    return result[0];
  }

  async getPortalEntries(filters?: { status?: string; position?: string }): Promise<PortalEntry[]> {
    const conditions: any[] = [];
    
    if (filters?.status) {
      conditions.push(eq(portalEntries.status, filters.status));
    }
    if (filters?.position) {
      conditions.push(ilike(portalEntries.position, `%${filters.position}%`));
    }
    
    const query = conditions.length > 0
      ? this.db.select().from(portalEntries).where(and(...conditions)).orderBy(desc(portalEntries.createdAt))
      : this.db.select().from(portalEntries).orderBy(desc(portalEntries.createdAt));
    
    return await query;
  }

  async getPortalEntryByPlayerAndSchool(playerName: string, fromSchool: string): Promise<PortalEntry | undefined> {
    const result = await this.db
      .select()
      .from(portalEntries)
      .where(and(
        ilike(portalEntries.playerName, playerName),
        ilike(portalEntries.fromSchool, fromSchool)
      ));
    return result[0];
  }

  async createAutomationLog(log: InsertAutomationLog): Promise<AutomationLog> {
    const result = await this.db
      .insert(automationLogs)
      .values(log)
      .returning();
    return result[0];
  }

  async getAutomationLogs(limit: number = 100): Promise<AutomationLog[]> {
    return await this.db
      .select()
      .from(automationLogs)
      .orderBy(desc(automationLogs.createdAt))
      .limit(limit);
  }

  async createPendingCoachUpdateFromAutomation(data: { coachName: string; field: string; oldValue?: string; newValue: string; source: string }): Promise<any> {
    // Find the coach by name
    const coachResults = await this.db
      .select()
      .from(coaches)
      .where(or(
        ilike(sql`${coaches.firstName} || ' ' || ${coaches.lastName}`, `%${data.coachName}%`),
        ilike(coaches.lastName, `%${data.coachName}%`)
      ));
    
    if (coachResults.length === 0) {
      return { success: false, error: 'Coach not found' };
    }
    
    const coach = coachResults[0];
    
    // Create pending field update for admin review
    const result = await this.db
      .insert(pendingFieldUpdates)
      .values({
        coachId: coach.id,
        fieldName: data.field,
        currentValue: data.oldValue,
        incomingValue: data.newValue,
        source: data.source,
        status: 'pending',
      })
      .returning();
    
    return { success: true, pending_review: true, updateId: result[0]?.id };
  }
}

export const storage = new DatabaseStorage();

import { drizzle } from "drizzle-orm/node-postgres";
import { eq, ilike, or, desc } from "drizzle-orm";
import pg from "pg";
import { 
  coaches, 
  coachingChanges, 
  rosterOpportunities,
  type Coach,
  type InsertCoach,
  type CoachingChange,
  type InsertCoachingChange,
  type RosterOpportunity,
  type InsertRosterOpportunity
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
}

export class DatabaseStorage implements IStorage {
  private db;

  constructor() {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
    });
    this.db = drizzle(pool);
  }

  async getCoaches(filters?: { division?: string; search?: string }): Promise<Coach[]> {
    let query = this.db.select().from(coaches);
    
    if (filters?.division) {
      query = query.where(eq(coaches.division, filters.division)) as any;
    }
    
    if (filters?.search) {
      query = query.where(
        or(
          ilike(coaches.name, `%${filters.search}%`),
          ilike(coaches.school, `%${filters.search}%`),
          ilike(coaches.position, `%${filters.search}%`)
        )
      ) as any;
    }
    
    const result = await query.orderBy(desc(coaches.createdAt));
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
}

export const storage = new DatabaseStorage();

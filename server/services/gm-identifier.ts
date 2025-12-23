import { db } from '../db';
import { coaches, gmDiscovery, schools } from '@shared/schema';
import { ilike, or, eq, sql } from 'drizzle-orm';
import { GM_TITLES, determineGMPriority } from './gm-discovery';

export async function identifyExistingGMs(): Promise<{
  identified: number;
  coaches: any[];
}> {
  const titleConditions = GM_TITLES.map(title => 
    ilike(coaches.positionTitle, `%${title}%`)
  );
  
  const potentialGMs = await db.select()
    .from(coaches)
    .where(or(...titleConditions));
  
  console.log(`[GM] Found ${potentialGMs.length} potential GMs in database`);
  
  for (const coach of potentialGMs) {
    const priority = determineGMPriority(coach.positionTitle || '');
    
    await db.update(coaches)
      .set({ 
        isGM: true,
        gmPriority: priority,
        featuredContact: priority === 1,
        updatedAt: new Date(),
      })
      .where(eq(coaches.id, coach.id));
  }
  
  return {
    identified: potentialGMs.length,
    coaches: potentialGMs,
  };
}

export async function getGMStats(): Promise<{
  totalGMs: number;
  schoolsWithGM: number;
  pendingReview: number;
  schoolsWithoutGM: number;
}> {
  const allGMs = await db.select()
    .from(coaches)
    .where(eq(coaches.isGM, true));
  
  const uniqueSchools = new Set(allGMs.map(gm => gm.schoolName).filter(Boolean));
  
  const pendingDiscoveries = await db.select()
    .from(gmDiscovery)
    .where(eq(gmDiscovery.status, 'pending'));
  
  const [schoolCountResult] = await db.select({ count: sql<number>`count(*)` }).from(schools);
  const totalSchoolsCount = schoolCountResult?.count || 0;
  
  return {
    totalGMs: allGMs.length,
    schoolsWithGM: uniqueSchools.size,
    pendingReview: pendingDiscoveries.length,
    schoolsWithoutGM: Math.max(0, Number(totalSchoolsCount) - uniqueSchools.size),
  };
}

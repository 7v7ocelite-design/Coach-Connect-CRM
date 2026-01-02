import { db } from '../db';
import { coaches } from '../../shared/schema';
import { eq, and, sql, inArray, ilike } from 'drizzle-orm';

interface MoveHistoryEntry {
  from: string;
  to: string;
  date: string;
  role: string;
}

export async function findPotentialDuplicates() {
  const duplicates = await db.execute(sql`
    SELECT 
      first_name, 
      last_name, 
      COUNT(*) as count,
      ARRAY_AGG(id) as ids,
      ARRAY_AGG(school_name) as schools
    FROM coaches
    WHERE is_archived = false OR is_archived IS NULL
    GROUP BY first_name, last_name
    HAVING COUNT(*) > 1
    ORDER BY count DESC
    LIMIT 100
  `);
  
  return duplicates.rows;
}

export async function mergeCoachRecords(keepId: string, archiveIds: string[]) {
  console.log(`[Dedup] Merging coaches - Keep: ${keepId}, Archive: ${archiveIds.join(', ')}`);
  
  try {
    if (archiveIds.includes(keepId)) {
      throw new Error('keepId cannot be in archiveIds');
    }
    
    const [keepRecord] = await db.select().from(coaches).where(eq(coaches.id, keepId));
    
    if (!keepRecord) {
      throw new Error(`Coach with id ${keepId} not found`);
    }
    
    const archiveRecords = await db.select().from(coaches).where(
      inArray(coaches.id, archiveIds)
    );
    
    if (archiveRecords.length !== archiveIds.length) {
      throw new Error('Some archive IDs were not found');
    }
    
    const previousSchools: string[] = [
      ...((keepRecord.previousSchools as string[]) || []),
      ...archiveRecords.map(r => r.schoolName).filter(Boolean) as string[]
    ];
    
    const moveHistory: MoveHistoryEntry[] = [
      ...((keepRecord.moveHistory as MoveHistoryEntry[]) || []),
      ...archiveRecords.map(r => ({
        from: r.schoolName || 'Unknown',
        to: keepRecord.schoolName || 'Current',
        date: new Date().toISOString().slice(0, 7),
        role: r.positionTitle || 'Unknown'
      }))
    ];
    
    await db.update(coaches)
      .set({
        previousSchools: previousSchools,
        moveHistory: moveHistory,
        lastVerifiedAt: new Date(),
      })
      .where(eq(coaches.id, keepId));
    
    await db.update(coaches)
      .set({ isArchived: true, archivedAt: new Date() })
      .where(inArray(coaches.id, archiveIds));
    
    console.log(`[Dedup] Successfully merged ${archiveIds.length} duplicates into ${keepId}`);
    return { success: true, merged: archiveIds.length };
    
  } catch (error) {
    console.error('[Dedup] Error merging coaches:', error);
    throw error;
  }
}

export async function detectCoachingMove(
  firstName: string, 
  lastName: string, 
  newSchool: string,
  newPosition: string
) {
  // Normalize inputs for case-insensitive comparison
  const normalizedFirst = firstName.trim();
  const normalizedLast = lastName.trim();
  const normalizedSchool = newSchool.trim().toLowerCase();
  
  const existing = await db.select()
    .from(coaches)
    .where(and(
      ilike(coaches.firstName, normalizedFirst),
      ilike(coaches.lastName, normalizedLast),
      sql`(is_archived = false OR is_archived IS NULL)`
    ))
    .limit(1);
  
  if (existing.length === 0) {
    return { isMove: false, existingCoach: null };
  }
  
  const coach = existing[0];
  const existingSchool = (coach.schoolName || '').trim().toLowerCase();
  
  // Compare schools case-insensitively
  if (existingSchool === normalizedSchool) {
    return { isMove: false, existingCoach: coach };
  }
  
  return { isMove: true, existingCoach: coach };
}

export async function handleCoachingMove(
  coachId: string,
  newSchool: string,
  newPosition: string
) {
  const [coach] = await db.select().from(coaches).where(eq(coaches.id, coachId));
  
  if (!coach) {
    throw new Error(`Coach with id ${coachId} not found`);
  }
  
  const previousSchools: string[] = [
    ...((coach.previousSchools as string[]) || []),
    coach.schoolName || ''
  ].filter(Boolean);
  
  const moveHistory: MoveHistoryEntry[] = [
    ...((coach.moveHistory as MoveHistoryEntry[]) || []),
    {
      from: coach.schoolName || 'Unknown',
      to: newSchool,
      date: new Date().toISOString().slice(0, 7),
      role: newPosition
    }
  ];
  
  await db.update(coaches)
    .set({
      schoolName: newSchool,
      positionTitle: newPosition,
      previousSchools: previousSchools,
      moveHistory: moveHistory,
      lastVerifiedAt: new Date(),
    })
    .where(eq(coaches.id, coachId));
  
  console.log(`[Dedup] Recorded coaching move: ${coach.firstName} ${coach.lastName} from ${coach.schoolName} to ${newSchool}`);
  return { success: true };
}

export async function batchMergeAllDuplicates() {
  const duplicates = await findPotentialDuplicates();
  
  const results = {
    processed: 0,
    merged: 0,
    archived: 0,
    errors: [] as string[]
  };

  for (const row of duplicates) {
    const ids = row.ids as string[];
    const firstName = row.first_name as string;
    const lastName = row.last_name as string;

    if (ids.length < 2) continue;

    const keepId = ids[0];
    const archiveIds = ids.slice(1);

    try {
      const result = await mergeCoachRecords(keepId, archiveIds);
      results.processed++;
      results.archived += result.merged;
      results.merged++;
      console.log(`[BatchMerge] Merged ${firstName} ${lastName}: kept ${keepId}, archived ${archiveIds.length}`);
    } catch (error: any) {
      results.errors.push(`${firstName} ${lastName}: ${error.message}`);
      console.error(`[BatchMerge] Failed to merge ${firstName} ${lastName}:`, error.message);
    }
  }

  console.log(`[BatchMerge] Complete: ${results.merged} groups merged, ${results.archived} records archived, ${results.errors.length} errors`);
  return results;
}

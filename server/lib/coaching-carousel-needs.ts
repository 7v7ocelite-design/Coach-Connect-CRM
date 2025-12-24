import { db } from '../db';
import { schoolPositionNeeds, schools } from '../../shared/schema';
import { ilike } from 'drizzle-orm';

const COACH_TO_PLAYER_POSITIONS: Record<string, string[]> = {
  'OC': ['QB', 'RB', 'WR', 'TE', 'OL'],
  'DC': ['DL', 'LB', 'CB', 'S'],
  'WR': ['WR'],
  'RB': ['RB'],
  'QB': ['QB'],
  'OL': ['OL'],
  'DL': ['DL'],
  'LB': ['LB'],
  'DB': ['CB', 'S'],
  'CB': ['CB'],
  'S': ['S'],
  'TE': ['TE'],
  'ST': ['K', 'P'],
};

interface CoachingMovement {
  coachName: string;
  fromSchool: string;
  toSchool: string | null;
  position: string;
  movementType: 'departure' | 'hire' | 'promotion';
}

export async function handleCoachDeparture(movement: CoachingMovement): Promise<{
  success: boolean;
  needsAdded: number;
  positions: string[];
}> {
  if (movement.movementType !== 'departure') {
    return { success: false, needsAdded: 0, positions: [] };
  }

  const school = await db.select().from(schools)
    .where(ilike(schools.name, `%${movement.fromSchool}%`))
    .limit(1);

  const schoolData = school[0];
  if (!schoolData) {
    return { success: false, needsAdded: 0, positions: [] };
  }

  const coachPos = normalizeCoachPosition(movement.position);
  const affectedPositions = COACH_TO_PLAYER_POSITIONS[coachPos] || [];

  if (affectedPositions.length === 0) {
    console.log(`No player positions mapped for coach role: ${movement.position} (normalized: ${coachPos || 'unknown'})`);
    return { success: false, needsAdded: 0, positions: [] };
  }

  let needsAdded = 0;
  for (const position of affectedPositions) {
    try {
      await db.insert(schoolPositionNeeds).values({
        schoolId: schoolData.id,
        schoolName: schoolData.name,
        division: schoolData.division,
        state: schoolData.state,
        position,
        needLevel: 'medium',
        spotsAvailable: 1,
        reason: `${movement.position} coach departed - new staff may recruit`,
        source: 'coaching_change',
        confidenceScore: 60,
        aiExtracted: true,
        verified: false,
        detectedAt: new Date(),
        expiresAt: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000),
        isActive: true,
      }).onConflictDoNothing();
      needsAdded++;
    } catch (e) {
      console.log(`Need insert skipped for ${schoolData.name} ${position}`);
    }
  }

  console.log(`Coach departure: ${movement.coachName} left ${movement.fromSchool}, added needs for ${affectedPositions.join(', ')}`);
  return { success: true, needsAdded, positions: affectedPositions };
}

export async function handleNewCoachHire(movement: CoachingMovement): Promise<{
  success: boolean;
  needsAdded: number;
  positions: string[];
}> {
  if (movement.movementType !== 'hire' || !movement.toSchool) {
    return { success: false, needsAdded: 0, positions: [] };
  }

  const school = await db.select().from(schools)
    .where(ilike(schools.name, `%${movement.toSchool}%`))
    .limit(1);

  const schoolData = school[0];
  if (!schoolData) {
    return { success: false, needsAdded: 0, positions: [] };
  }

  const coachPos = normalizeCoachPosition(movement.position);
  const affectedPositions = COACH_TO_PLAYER_POSITIONS[coachPos] || [];

  let needsAdded = 0;
  for (const position of affectedPositions) {
    try {
      await db.insert(schoolPositionNeeds).values({
        schoolId: schoolData.id,
        schoolName: schoolData.name,
        division: schoolData.division,
        state: schoolData.state,
        position,
        needLevel: 'medium',
        spotsAvailable: 1,
        reason: `New ${movement.position} coach hired - likely recruiting`,
        source: 'coaching_change',
        confidenceScore: 55,
        aiExtracted: true,
        verified: false,
        detectedAt: new Date(),
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        isActive: true,
      }).onConflictDoNothing();
      needsAdded++;
    } catch (e) {
      console.log(`Need insert skipped for ${schoolData.name} ${position}`);
    }
  }

  return { success: true, needsAdded, positions: affectedPositions };
}

function normalizeCoachPosition(title: string): string {
  const lower = title.toLowerCase();
  
  if (lower.includes('offensive coordinator') || lower.includes('oc')) return 'OC';
  if (lower.includes('defensive coordinator') || lower.includes('dc')) return 'DC';
  if (lower.includes('wide receiver') || lower.includes('wr')) return 'WR';
  if (lower.includes('running back') || lower.includes('rb')) return 'RB';
  if (lower.includes('quarterback') || lower.includes('qb')) return 'QB';
  if (lower.includes('offensive line') || lower.includes('ol')) return 'OL';
  if (lower.includes('defensive line') || lower.includes('dl')) return 'DL';
  if (lower.includes('linebacker') || lower.includes('lb')) return 'LB';
  if (lower.includes('defensive back') || lower.includes('db')) return 'DB';
  if (lower.includes('cornerback') || lower.includes('cb')) return 'CB';
  if (lower.includes('safety')) return 'S';
  if (lower.includes('tight end') || lower.includes('te')) return 'TE';
  if (lower.includes('special teams')) return 'ST';
  
  return '';
}

export { COACH_TO_PLAYER_POSITIONS, normalizeCoachPosition };

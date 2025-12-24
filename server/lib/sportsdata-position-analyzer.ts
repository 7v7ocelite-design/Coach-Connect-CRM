import { 
  getAllTeams, 
  getTeamRoster, 
  getAllDepthCharts,
  getInjuries,
  normalizePosition,
  SportsDataTeam,
  SportsDataPlayer,
  DepthChartEntry,
  InjuryReport
} from './sportsdata-client';
import { db } from '../db';
import { schools, schoolPositionNeeds } from '../../shared/schema';
import { eq, ilike, and } from 'drizzle-orm';

interface PositionDepth {
  position: string;
  total: number;
  starters: number;
  backups: number;
  seniors: number;
  injured: number;
}

export async function analyzeTeamNeeds(
  teamKey: string,
  roster: SportsDataPlayer[],
  depthCharts: DepthChartEntry[],
  injuries: InjuryReport[]
): Promise<PositionDepth[]> {
  const teamDepth = depthCharts.filter(d => d.Name?.includes(teamKey) || d.TeamID === roster[0]?.TeamID);
  
  const positionGroups: Record<string, SportsDataPlayer[]> = {};
  
  for (const player of roster) {
    const pos = normalizePosition(player.Position || '');
    if (!pos) continue;
    if (!positionGroups[pos]) positionGroups[pos] = [];
    
    const depthEntry = teamDepth.find(d => d.PlayerID === player.PlayerID);
    player.DepthOrder = depthEntry?.DepthOrder || 99;
    
    positionGroups[pos].push(player);
  }
  
  const analysis: PositionDepth[] = [];
  
  for (const [position, players] of Object.entries(positionGroups)) {
    const seniors = players.filter(p => 
      p.Class === 'SR' || p.Class === 'GR' || p.Class === 'Senior' || p.Class === 'Graduate'
    ).length;
    
    const injured = players.filter(p => {
      const playerInjury = injuries.find(i => i.PlayerID === p.PlayerID);
      return playerInjury && (
        playerInjury.InjuryStatus === 'Out' || 
        playerInjury.InjuryStatus === 'Doubtful' ||
        playerInjury.InjuryNotes?.toLowerCase().includes('season')
      );
    }).length;
    
    const starters = players.filter(p => p.DepthOrder === 1).length;
    const backups = players.filter(p => p.DepthOrder && p.DepthOrder > 1 && p.DepthOrder <= 3).length;
    
    analysis.push({
      position,
      total: players.length,
      starters,
      backups,
      seniors,
      injured,
    });
  }
  
  return analysis;
}

export async function generatePositionNeedsFromRoster(
  schoolId: string,
  schoolName: string,
  teamKey: string,
  division?: string | null,
  state?: string | null
): Promise<{ needsAdded: number; needsUpdated: number }> {
  let needsAdded = 0, needsUpdated = 0;
  
  const [roster, depthCharts, injuries] = await Promise.all([
    getTeamRoster(teamKey),
    getAllDepthCharts(),
    getInjuries(),
  ]);
  
  if (!roster || roster.length === 0) {
    console.log(`No roster data found for ${teamKey}`);
    return { needsAdded: 0, needsUpdated: 0 };
  }
  
  const analysis = await analyzeTeamNeeds(teamKey, roster, depthCharts, injuries);
  
  for (const pos of analysis) {
    let needLevel: 'critical' | 'high' | 'medium' | 'low' | null = null;
    let reason = '';
    let confidence = 0;
    let spotsAvailable = 1;
    
    if (pos.total <= 2) {
      needLevel = 'critical';
      reason = `Only ${pos.total} scholarship players at ${pos.position}`;
      confidence = 95;
      spotsAvailable = 3 - pos.total;
    } else if (pos.seniors >= 1 && pos.starters <= pos.seniors) {
      needLevel = 'high';
      reason = `Starter graduating - ${pos.seniors} senior(s) at ${pos.position}`;
      confidence = 95;
      spotsAvailable = pos.seniors;
    } else if (pos.injured >= 1 && pos.starters <= pos.injured) {
      needLevel = 'high';
      reason = `${pos.injured} starter(s) injured at ${pos.position}`;
      confidence = 90;
      spotsAvailable = pos.injured;
    } else if (pos.total <= 3) {
      needLevel = 'medium';
      reason = `Limited depth at ${pos.position} (${pos.total} players)`;
      confidence = 70;
      spotsAvailable = 1;
    } else if (pos.seniors >= 2) {
      needLevel = 'medium';
      reason = `${pos.seniors} seniors graduating at ${pos.position}`;
      confidence = 75;
      spotsAvailable = pos.seniors;
    }
    
    if (needLevel) {
      const existing = await db.select().from(schoolPositionNeeds)
        .where(and(
          eq(schoolPositionNeeds.schoolId, schoolId),
          eq(schoolPositionNeeds.position, pos.position)
        ))
        .limit(1);
      
      if (existing.length > 0) {
        await db.update(schoolPositionNeeds)
          .set({
            needLevel,
            spotsAvailable: Math.max(1, spotsAvailable),
            reason,
            confidenceScore: confidence,
            detectedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(schoolPositionNeeds.id, existing[0].id));
        needsUpdated++;
      } else {
        await db.insert(schoolPositionNeeds).values({
          schoolId,
          schoolName,
          division,
          state,
          position: pos.position,
          needLevel,
          spotsAvailable: Math.max(1, spotsAvailable),
          reason,
          source: 'sportsdata',
          confidenceScore: confidence,
          aiExtracted: false,
          verified: true,
          detectedAt: new Date(),
          expiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
          isActive: true,
        }).onConflictDoNothing();
        needsAdded++;
      }
      
      console.log(`${needLevel.toUpperCase()}: ${schoolName} needs ${pos.position} (${reason})`);
    }
  }
  
  return { needsAdded, needsUpdated };
}

export async function detectInjuryOpportunities(): Promise<{ schoolsAffected: number; needsAdded: number }> {
  const injuries = await getInjuries();
  let schoolsAffected = 0, needsAdded = 0;
  
  const significantInjuries = injuries.filter(i => 
    i.InjuryStatus === 'Out' || 
    i.InjuryStatus === 'Doubtful' ||
    i.InjuryNotes?.toLowerCase().includes('season')
  );
  
  const schoolsProcessed = new Set<string>();
  
  for (const injury of significantInjuries) {
    if (!injury.Team) continue;
    
    const school = await db.select().from(schools)
      .where(ilike(schools.name, `%${injury.Team}%`))
      .limit(1);
    
    const schoolData = school[0];
    if (!schoolData) continue;
    
    if (!schoolsProcessed.has(schoolData.id)) {
      schoolsProcessed.add(schoolData.id);
      schoolsAffected++;
    }
    
    const position = normalizePosition(injury.Position || '');
    if (!position) continue;
    
    const isSeasonEnding = injury.InjuryNotes?.toLowerCase().includes('season');
    
    try {
      await db.insert(schoolPositionNeeds).values({
        schoolId: schoolData.id,
        schoolName: schoolData.name,
        division: schoolData.division,
        state: schoolData.state,
        position,
        needLevel: isSeasonEnding ? 'critical' : 'high',
        spotsAvailable: 1,
        reason: `${injury.FirstName} ${injury.LastName} injured (${injury.InjuryBodyPart || 'undisclosed'})`,
        source: 'sportsdata',
        confidenceScore: 90,
        aiExtracted: false,
        verified: true,
        playerName: `${injury.FirstName} ${injury.LastName}`,
        detectedAt: new Date(),
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        isActive: true,
      }).onConflictDoNothing();
      needsAdded++;
    } catch (e) {
      console.log(`Injury need insert skipped for ${schoolData.name} ${position}`);
    }
  }
  
  return { schoolsAffected, needsAdded };
}

export async function syncSchoolRosterNeeds(schoolName: string): Promise<{
  success: boolean;
  message: string;
  needsAdded: number;
  needsUpdated: number;
}> {
  const school = await db.select().from(schools)
    .where(ilike(schools.name, `%${schoolName}%`))
    .limit(1);
  
  if (!school[0]) {
    return { success: false, message: `School not found: ${schoolName}`, needsAdded: 0, needsUpdated: 0 };
  }
  
  const allTeams = await getAllTeams();
  const matchingTeam = allTeams.find(t => 
    t.School.toLowerCase().includes(schoolName.toLowerCase()) ||
    schoolName.toLowerCase().includes(t.School.toLowerCase())
  );
  
  if (!matchingTeam) {
    return { success: false, message: `Team not found in SportsData: ${schoolName}`, needsAdded: 0, needsUpdated: 0 };
  }
  
  const result = await generatePositionNeedsFromRoster(
    school[0].id,
    school[0].name,
    matchingTeam.Key,
    school[0].division,
    school[0].state
  );
  
  return {
    success: true,
    message: `Synced ${matchingTeam.School}: added ${result.needsAdded}, updated ${result.needsUpdated} needs`,
    ...result,
  };
}

export async function syncAllTeamNeeds(limit: number = 50): Promise<{
  teamsScanned: number;
  totalNeedsAdded: number;
  totalNeedsUpdated: number;
}> {
  const allTeams = await getAllTeams();
  const fbsTeams = allTeams.filter(t => 
    t.Conference && !t.Conference.includes('FCS') && t.Division !== 'FCS'
  ).slice(0, limit);
  
  console.log(`Scanning ${fbsTeams.length} FBS teams for position needs...`);
  
  let totalNeedsAdded = 0, totalNeedsUpdated = 0;
  
  for (const team of fbsTeams) {
    const school = await db.select().from(schools)
      .where(ilike(schools.name, `%${team.School}%`))
      .limit(1);
    
    if (school[0]) {
      console.log(`Analyzing ${team.School}...`);
      
      try {
        const result = await generatePositionNeedsFromRoster(
          school[0].id,
          school[0].name,
          team.Key,
          school[0].division,
          school[0].state
        );
        totalNeedsAdded += result.needsAdded;
        totalNeedsUpdated += result.needsUpdated;
      } catch (e) {
        console.error(`Error analyzing ${team.School}:`, e);
      }
      
      await new Promise(r => setTimeout(r, 500));
    }
  }
  
  console.log('Team needs sync complete');
  return { teamsScanned: fbsTeams.length, totalNeedsAdded, totalNeedsUpdated };
}

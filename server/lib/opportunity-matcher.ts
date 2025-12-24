interface MatchScores {
  positionNeed: number;
  levelFit: number;
  academicFit: number;
  geographicFit: number;
  schemeFit: number;
}

interface SchoolPositionNeed {
  id: number;
  schoolId?: number | null;
  schoolName?: string | null;
  division?: string | null;
  conference?: string | null;
  state?: string | null;
  position: string | null;
  needLevel: string | null;
  spotsAvailable?: number | null;
  minGpa?: string | null;
  scholarshipAvailable?: boolean | null;
  preferredYears?: string[] | null;
  notes?: string | null;
  reason?: string | null;
  expiresAt?: Date | null;
}

interface UserProfile {
  id: number;
  userId: string;
  position?: string | null;
  currentDivision?: string | null;
  gpa?: string | null;
  preferredRegions?: string[] | null;
  preferredStates?: string | null;
  statsSummary?: string | null;
  heightInches?: number | null;
  eligibilityYears?: number | null;
}

export function calculateFitScore(scores: MatchScores): number {
  const weights = {
    positionNeed: 0.35,
    levelFit: 0.25,
    academicFit: 0.15,
    geographicFit: 0.15,
    schemeFit: 0.10,
  };
  
  return Math.round(
    (scores.positionNeed * weights.positionNeed) +
    (scores.levelFit * weights.levelFit) +
    (scores.academicFit * weights.academicFit) +
    (scores.geographicFit * weights.geographicFit) +
    (scores.schemeFit * weights.schemeFit)
  );
}

export function scorePositionNeed(
  needLevel: string | null,
  athletePosition: string | null,
  schoolPosition: string | null
): { score: number; isMatch: boolean; isRelated: boolean } {
  if (!athletePosition || !schoolPosition) {
    return { score: 0, isMatch: false, isRelated: false };
  }
  
  const isMatch = athletePosition.toLowerCase() === schoolPosition.toLowerCase();
  const isRelated = !isMatch && isRelatedPosition(athletePosition, schoolPosition);
  
  if (!isMatch && !isRelated) {
    return { score: 0, isMatch: false, isRelated: false };
  }
  
  const needLevelScores: Record<string, number> = {
    'critical': 100,
    'high': 80,
    'medium': 50,
    'low': 25,
  };
  
  const baseScore = needLevelScores[needLevel || 'medium'] || 50;
  const positionMultiplier = isMatch ? 1.0 : 0.7;
  
  return {
    score: Math.round(baseScore * positionMultiplier),
    isMatch,
    isRelated,
  };
}

export function scoreLevelFit(
  currentDivision: string | null,
  targetDivision: string | null
): number {
  if (!currentDivision || !targetDivision) return 50;
  
  const levelMap: Record<string, number> = {
    'FBS Power 4': 5,
    'FBS': 4,
    'FBS Group of 5': 4,
    'FCS': 3,
    'D2': 2,
    'D3': 1,
    'NAIA': 1,
    'JUCO': 1,
  };
  
  const normalizeDivision = (div: string): number => {
    for (const [key, value] of Object.entries(levelMap)) {
      if (div.toUpperCase().includes(key.toUpperCase())) {
        return value;
      }
    }
    return 2;
  };
  
  const current = normalizeDivision(currentDivision);
  const target = normalizeDivision(targetDivision);
  const diff = target - current;
  
  if (diff === 0) return 90;
  if (diff === 1) return 70;
  if (diff === 2) return 40;
  if (diff >= 3) return 15;
  if (diff < 0) return 95;
  
  return 50;
}

export function scoreAcademicFit(
  athleteGPA: number | string | null,
  schoolMinGPA: number | string | null
): number {
  const gpa = athleteGPA ? Number(athleteGPA) : null;
  const minGPA = schoolMinGPA ? Number(schoolMinGPA) : null;
  
  if (!gpa) return 50;
  if (!minGPA) return 80;
  
  if (gpa >= minGPA + 0.5) return 100;
  if (gpa >= minGPA) return 85;
  if (gpa >= minGPA - 0.3) return 40;
  return 10;
}

export function scoreGeographicFit(
  preferredRegions: string[] | null,
  schoolState: string | null
): number {
  if (!preferredRegions || preferredRegions.length === 0) return 70;
  if (!schoolState) return 50;
  
  const regionStates: Record<string, string[]> = {
    'Northeast': ['CT', 'DE', 'MA', 'MD', 'ME', 'NH', 'NJ', 'NY', 'PA', 'RI', 'VT'],
    'Southeast': ['AL', 'AR', 'FL', 'GA', 'KY', 'LA', 'MS', 'NC', 'SC', 'TN', 'VA', 'WV'],
    'Midwest': ['IA', 'IL', 'IN', 'KS', 'MI', 'MN', 'MO', 'ND', 'NE', 'OH', 'SD', 'WI'],
    'Southwest': ['AZ', 'NM', 'OK', 'TX'],
    'West': ['CA', 'CO', 'HI', 'ID', 'MT', 'NV', 'OR', 'UT', 'WA', 'WY', 'AK'],
  };
  
  for (const region of preferredRegions) {
    if (regionStates[region]?.includes(schoolState.toUpperCase())) {
      return 100;
    }
  }
  
  return 30;
}

export function scoreSchemeFit(
  athletePosition: string | null,
  athleteStats: string | null,
  schoolScheme: string | null
): number {
  return 70;
}

export function isRelatedPosition(athletePos: string | null, schoolPos: string | null): boolean {
  if (!athletePos || !schoolPos) return false;
  
  const positionGroups = [
    ['QB'],
    ['RB', 'FB', 'HB'],
    ['WR', 'SLOT'],
    ['TE', 'H-BACK'],
    ['OT', 'OG', 'C', 'OL'],
    ['DE', 'DT', 'NT', 'DL', 'EDGE'],
    ['ILB', 'OLB', 'LB', 'MIKE', 'WILL', 'SAM'],
    ['CB', 'S', 'FS', 'SS', 'DB', 'NICKEL'],
    ['K', 'P', 'LS'],
    ['ATH', 'ATHLETE'],
  ];
  
  const athleteUpper = athletePos.toUpperCase();
  const schoolUpper = schoolPos.toUpperCase();
  
  for (const group of positionGroups) {
    const athleteInGroup = group.some(p => athleteUpper.includes(p) || p.includes(athleteUpper));
    const schoolInGroup = group.some(p => schoolUpper.includes(p) || p.includes(schoolUpper));
    if (athleteInGroup && schoolInGroup) {
      return true;
    }
  }
  
  return false;
}

export function generateMatchReasons(
  profile: UserProfile,
  need: SchoolPositionNeed,
  scores: MatchScores
): string[] {
  const reasons: string[] = [];
  
  if (need.needLevel === 'critical') {
    reasons.push(`CRITICAL NEED: ${need.schoolName || 'School'} urgently needs a ${profile.position}`);
  } else if (need.needLevel === 'high') {
    reasons.push(`HIGH NEED: ${need.spotsAvailable || 1} ${profile.position} spot${(need.spotsAvailable || 1) > 1 ? 's' : ''} available`);
  }
  
  if (need.reason) {
    const reasonText: Record<string, string> = {
      'graduation': 'Starter graduating',
      'transfer_out': 'Player transferred out',
      'injury': 'Depth needed due to injury',
      'depth': 'Building depth at position',
    };
    reasons.push(reasonText[need.reason] || need.reason);
  }
  
  if (scores.levelFit >= 90) {
    reasons.push(`Great level fit: ${profile.currentDivision || 'Your level'} to ${need.division}`);
  } else if (scores.levelFit >= 70) {
    reasons.push(`Realistic move: ${profile.currentDivision || 'Your level'} to ${need.division}`);
  }
  
  if (scores.academicFit >= 85 && profile.gpa && need.minGpa) {
    reasons.push(`Academics: Your ${profile.gpa} GPA exceeds their ${need.minGpa} minimum`);
  }
  
  if (scores.geographicFit >= 90) {
    reasons.push(`Location: ${need.state} is in your preferred region`);
  }
  
  if (need.scholarshipAvailable) {
    reasons.push('Scholarship available');
  }
  
  if (need.spotsAvailable && need.spotsAvailable > 1) {
    reasons.push(`${need.spotsAvailable} spots available`);
  }
  
  return reasons;
}

export async function generateMatchesForAthlete(
  userId: string,
  storage: any
): Promise<any[]> {
  const profile = await storage.getUserProfile(userId);
  
  if (!profile || !profile.position) {
    throw new Error('Athlete profile incomplete - position required');
  }
  
  const needs = await storage.getSchoolPositionNeeds({});
  
  const matches: any[] = [];
  
  for (const need of needs) {
    const positionResult = scorePositionNeed(need.needLevel, profile.position, need.position);
    
    if (!positionResult.isMatch && !positionResult.isRelated) {
      continue;
    }
    
    const scores: MatchScores = {
      positionNeed: positionResult.score,
      levelFit: scoreLevelFit(profile.currentDivision, need.division),
      academicFit: scoreAcademicFit(profile.gpa, need.minGpa),
      geographicFit: scoreGeographicFit(profile.preferredRegions, need.state),
      schemeFit: scoreSchemeFit(profile.position, profile.statsSummary, need.notes),
    };
    
    const fitScore = calculateFitScore(scores);
    
    if (fitScore >= 50) {
      const reasons = generateMatchReasons(profile, need, scores);
      
      matches.push({
        userProfileId: profile.id,
        userId: userId,
        schoolPositionNeedId: need.id,
        schoolName: need.schoolName,
        division: need.division,
        conference: need.conference,
        position: profile.position,
        fitScore,
        positionNeedScore: scores.positionNeed,
        levelFitScore: scores.levelFit,
        academicFitScore: scores.academicFit,
        geographicFitScore: scores.geographicFit,
        schemeFitScore: scores.schemeFit,
        matchReasons: reasons,
        spotsAvailable: need.spotsAvailable,
        scholarshipAvailable: need.scholarshipAvailable,
        status: 'new',
      });
    }
  }
  
  matches.sort((a, b) => b.fitScore - a.fitScore);
  
  await storage.deleteOpportunityMatchesForUser(userId);
  
  const savedMatches = [];
  for (const match of matches.slice(0, 50)) {
    const saved = await storage.createOpportunityMatch(match);
    savedMatches.push(saved);
  }
  
  return savedMatches;
}

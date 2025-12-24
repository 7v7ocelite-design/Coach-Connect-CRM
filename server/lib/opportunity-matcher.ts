interface MatchScores {
  positionNeed: number;
  levelFit: number;
  academicFit: number;
  geographicFit: number;
  schemeFit: number;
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
  preferredStates: string | null,
  schoolState: string | null
): number {
  if (!preferredStates) return 70;
  if (!schoolState) return 50;
  
  const preferredList = preferredStates.split(',').map(s => s.trim().toLowerCase());
  const schoolStateLower = schoolState.toLowerCase();
  
  if (preferredList.some(s => schoolStateLower.includes(s) || s.includes(schoolStateLower))) {
    return 100;
  }
  
  const regionMap: Record<string, string[]> = {
    'southwest': ['tx', 'texas', 'ok', 'oklahoma', 'nm', 'new mexico', 'az', 'arizona'],
    'southeast': ['fl', 'florida', 'ga', 'georgia', 'al', 'alabama', 'sc', 'south carolina', 'nc', 'north carolina', 'tn', 'tennessee', 'la', 'louisiana', 'ms', 'mississippi'],
    'midwest': ['oh', 'ohio', 'mi', 'michigan', 'in', 'indiana', 'il', 'illinois', 'wi', 'wisconsin', 'mn', 'minnesota', 'ia', 'iowa', 'mo', 'missouri'],
    'west': ['ca', 'california', 'or', 'oregon', 'wa', 'washington', 'nv', 'nevada', 'ut', 'utah', 'co', 'colorado'],
    'northeast': ['ny', 'new york', 'pa', 'pennsylvania', 'nj', 'new jersey', 'ct', 'connecticut', 'ma', 'massachusetts'],
  };
  
  for (const [_, states] of Object.entries(regionMap)) {
    const preferredInRegion = preferredList.some(s => states.includes(s));
    const schoolInRegion = states.some(s => schoolStateLower.includes(s));
    if (preferredInRegion && schoolInRegion) {
      return 75;
    }
  }
  
  return 40;
}

export function scoreSchemeFit(
  athletePosition: string | null,
  schoolNotes: string | null
): number {
  if (!athletePosition || !schoolNotes) return 70;
  return 70;
}

function isRelatedPosition(athletePos: string | null, schoolPos: string | null): boolean {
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

export { isRelatedPosition };

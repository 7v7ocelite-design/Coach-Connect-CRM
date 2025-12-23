// Opportunity Inference Engine
// Predicts roster opportunities based on coaching changes

export interface InferredOpportunity {
  positions: string[];
  opportunityLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  reason: string;
}

// Position mapping for coaching changes
const POSITION_MAPPINGS: Record<string, { positions: string[], level: 'HIGH' | 'MEDIUM' | 'LOW' }> = {
  // Head Coach - ALL positions affected
  'HC': { positions: ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB', 'K', 'P'], level: 'HIGH' },
  'Head Coach': { positions: ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB', 'K', 'P'], level: 'HIGH' },
  
  // Offensive Coordinator - Offensive skill positions
  'OC': { positions: ['QB', 'WR', 'TE', 'RB', 'OL'], level: 'HIGH' },
  'Offensive Coordinator': { positions: ['QB', 'WR', 'TE', 'RB', 'OL'], level: 'HIGH' },
  'Co-OC': { positions: ['QB', 'WR', 'TE', 'RB', 'OL'], level: 'HIGH' },
  
  // Defensive Coordinator - Defensive positions
  'DC': { positions: ['DL', 'LB', 'DB'], level: 'HIGH' },
  'Defensive Coordinator': { positions: ['DL', 'LB', 'DB'], level: 'HIGH' },
  'Co-DC': { positions: ['DL', 'LB', 'DB'], level: 'HIGH' },
  
  // Position-specific coaches
  'QB': { positions: ['QB'], level: 'MEDIUM' },
  'Quarterbacks': { positions: ['QB'], level: 'MEDIUM' },
  'QB Coach': { positions: ['QB'], level: 'MEDIUM' },
  
  'RB': { positions: ['RB'], level: 'MEDIUM' },
  'Running Backs': { positions: ['RB'], level: 'MEDIUM' },
  'RB Coach': { positions: ['RB'], level: 'MEDIUM' },
  
  'WR': { positions: ['WR'], level: 'MEDIUM' },
  'Wide Receivers': { positions: ['WR'], level: 'MEDIUM' },
  'WR Coach': { positions: ['WR'], level: 'MEDIUM' },
  'Passing Game Coordinator': { positions: ['QB', 'WR', 'TE'], level: 'MEDIUM' },
  
  'TE': { positions: ['TE'], level: 'MEDIUM' },
  'Tight Ends': { positions: ['TE'], level: 'MEDIUM' },
  'TE Coach': { positions: ['TE'], level: 'MEDIUM' },
  
  'OL': { positions: ['OL'], level: 'MEDIUM' },
  'Offensive Line': { positions: ['OL'], level: 'MEDIUM' },
  'OL Coach': { positions: ['OL'], level: 'MEDIUM' },
  
  'DL': { positions: ['DL'], level: 'MEDIUM' },
  'Defensive Line': { positions: ['DL'], level: 'MEDIUM' },
  'DL Coach': { positions: ['DL'], level: 'MEDIUM' },
  
  'LB': { positions: ['LB'], level: 'MEDIUM' },
  'Linebackers': { positions: ['LB'], level: 'MEDIUM' },
  'LB Coach': { positions: ['LB'], level: 'MEDIUM' },
  
  'DB': { positions: ['DB'], level: 'MEDIUM' },
  'Defensive Backs': { positions: ['DB'], level: 'MEDIUM' },
  'Secondary': { positions: ['DB'], level: 'MEDIUM' },
  'DB Coach': { positions: ['DB'], level: 'MEDIUM' },
  'Safeties': { positions: ['DB'], level: 'MEDIUM' },
  'Cornerbacks': { positions: ['DB'], level: 'MEDIUM' },
  
  // Special Teams
  'Special Teams': { positions: ['K', 'P'], level: 'LOW' },
  'ST Coordinator': { positions: ['K', 'P'], level: 'LOW' },
};

export function inferOpportunities(position: string | null | undefined): InferredOpportunity | null {
  if (!position) return null;
  
  const positionUpper = position.toUpperCase().trim();
  
  // Direct match
  if (POSITION_MAPPINGS[positionUpper]) {
    const mapping = POSITION_MAPPINGS[positionUpper];
    return {
      positions: mapping.positions,
      opportunityLevel: mapping.level,
      reason: `New ${position} creates opportunities for ${mapping.positions.join(', ')} positions`,
    };
  }
  
  // Try case-insensitive partial match
  for (const [key, mapping] of Object.entries(POSITION_MAPPINGS)) {
    if (position.toLowerCase().includes(key.toLowerCase()) || 
        key.toLowerCase().includes(position.toLowerCase())) {
      return {
        positions: mapping.positions,
        opportunityLevel: mapping.level,
        reason: `New ${position} creates opportunities for ${mapping.positions.join(', ')} positions`,
      };
    }
  }
  
  return null;
}

export function matchesUserPosition(userPosition: string, inferredPositions: string[]): boolean {
  if (!userPosition || !inferredPositions?.length) return false;
  
  const normalizedUser = userPosition.toUpperCase().trim();
  return inferredPositions.some(p => 
    p.toUpperCase() === normalizedUser || 
    normalizedUser.includes(p.toUpperCase())
  );
}

export function getOpportunityBadge(opportunity: InferredOpportunity): {
  text: string;
  color: string;
} {
  switch (opportunity.opportunityLevel) {
    case 'HIGH':
      return { text: 'HIGH OPPORTUNITY', color: 'bg-green-100 text-green-800 border-green-300' };
    case 'MEDIUM':
      return { text: 'OPPORTUNITY', color: 'bg-amber-100 text-amber-800 border-amber-300' };
    case 'LOW':
      return { text: 'POTENTIAL', color: 'bg-gray-100 text-gray-700 border-gray-300' };
  }
}

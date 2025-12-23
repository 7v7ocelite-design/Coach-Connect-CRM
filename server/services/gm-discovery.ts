// GM Title variations for identification
export const GM_TITLES = [
  // Primary GM titles
  'General Manager',
  'GM',
  'Director of Player Personnel',
  'VP of Player Personnel',
  'Vice President of Player Personnel',
  'Director of Football Operations',
  'VP of Football Operations',
  'Chief of Staff',
  'Director of Roster Management',
  'Assistant AD for Football',
  'Assistant Athletic Director for Football',
  'Director of Football Strategy',
  'Director of Scouting',
  'Director of Football Analytics',
  'Senior Director of Player Personnel',
  'Executive Director of Player Personnel',
  
  // Portal-specific roles
  'Director of Transfer Portal',
  'Transfer Portal Coordinator',
  'Director of NIL',
  'NIL Coordinator',
  
  // Operations roles that often handle roster
  'Director of On-Campus Recruiting',
  'Director of Football Recruiting',
  'Recruiting Coordinator',
];

// Keywords that indicate GM-level responsibility
export const GM_KEYWORDS = [
  'roster',
  'portal',
  'personnel',
  'NIL',
  'scholarship',
  'recruiting operations',
  'player acquisition',
  'roster management',
];

export function determineGMPriority(title: string): number {
  const lowerTitle = title.toLowerCase();
  
  // Priority 1: Primary GM/Personnel Director
  if (
    lowerTitle.includes('general manager') ||
    lowerTitle.includes('director of player personnel') ||
    lowerTitle.includes('vp of player personnel') ||
    lowerTitle.includes('chief of staff')
  ) {
    return 1;
  }
  
  // Priority 2: Football Operations
  if (
    lowerTitle.includes('director of football operations') ||
    lowerTitle.includes('director of roster') ||
    lowerTitle.includes('director of scouting')
  ) {
    return 2;
  }
  
  // Priority 3: Recruiting/Portal specific
  if (
    lowerTitle.includes('transfer portal') ||
    lowerTitle.includes('recruiting coordinator') ||
    lowerTitle.includes('nil')
  ) {
    return 3;
  }
  
  return 4; // Other GM-adjacent roles
}

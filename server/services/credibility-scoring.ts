// Source-Based Credibility Scoring System
// Scores Twitter accounts based on their reliability for CFB intel

export interface CredibilityScore {
  score: number;  // 0-100
  tier: 'official' | 'national_insider' | 'beat_writer' | 'aggregator' | 'unverified';
  label: string;
  boost: number;  // Multiplier for confidence score
}

// Known credible accounts - add more as needed
const OFFICIAL_ACCOUNTS = new Set([
  'ncaa', 'cfbplayoff', 'espncfb', 'espn', 'cbssportscfb',
  'on3sports', 'on3recruits', 'foxsportscfb', '247sports',
]);

const NATIONAL_INSIDERS = new Set([
  'petethamel', 'brfreed', 'rossdellengersi', 'rloopnfl',
  'brucefeldmancfb', 'danwetzel', 'adamschefter', 'brett_mcmurphy',
  'matthayes', 'dennisdoddcbs', 'mabornsports', 'apmarklong',
  'slopechtea', 'mabornsports', 'christylawrence', 'treywallace_',
  'johnnileyinsider', 'max_olson', 'alexscarbro', 'gerardparker_',
]);

const BEAT_WRITERS = new Set([
  // SEC
  'chrislittmann', 'mikeblakesports', 'gataborell', 'aldotcom',
  // Big Ten
  'mgoblog', 'eleikinamikelek', 
  // Big 12
  'davidubben', 'carminecoppola',
  // ACC
  'accnetwork', 
  // Pac-12
  'brucefeldmancfb',
]);

const AGGREGATORS = new Set([
  'transferportal', 'cfbtransferportal', 'ncaatransferportal',
  'collegefootballnews', 'cfbnation', 'ncaafnation',
]);

export function getCredibilityScore(username: string, isVerified: boolean = false): CredibilityScore {
  const normalizedUsername = username.toLowerCase().replace('@', '');
  
  // Official accounts: 95-100
  if (OFFICIAL_ACCOUNTS.has(normalizedUsername)) {
    return {
      score: 98,
      tier: 'official',
      label: 'Official Source',
      boost: 1.15,
    };
  }
  
  // National insiders: 85-95
  if (NATIONAL_INSIDERS.has(normalizedUsername)) {
    return {
      score: 90,
      tier: 'national_insider',
      label: 'National Insider',
      boost: 1.10,
    };
  }
  
  // Beat writers: 80-92
  if (BEAT_WRITERS.has(normalizedUsername)) {
    return {
      score: 85,
      tier: 'beat_writer',
      label: 'Beat Writer',
      boost: 1.05,
    };
  }
  
  // Aggregators: 50-75
  if (AGGREGATORS.has(normalizedUsername)) {
    return {
      score: 65,
      tier: 'aggregator',
      label: 'Aggregator',
      boost: 0.95,
    };
  }
  
  // Verified accounts get a boost
  if (isVerified) {
    return {
      score: 60,
      tier: 'unverified',
      label: 'Verified Account',
      boost: 1.0,
    };
  }
  
  // Unverified: <50
  return {
    score: 40,
    tier: 'unverified',
    label: 'Unverified',
    boost: 0.85,
  };
}

export function adjustConfidenceWithCredibility(
  rawConfidence: number, 
  credibility: CredibilityScore
): number {
  // Apply credibility boost to raw confidence
  const adjusted = rawConfidence * credibility.boost;
  // Cap at 1.0
  return Math.min(adjusted, 1.0);
}

export function isHighCredibilitySource(username: string): boolean {
  const credibility = getCredibilityScore(username);
  return credibility.score >= 80;
}

// Get credibility badge info for UI
export function getCredibilityBadge(credibility: CredibilityScore): {
  text: string;
  color: string;
} {
  switch (credibility.tier) {
    case 'official':
      return { text: 'Official', color: 'bg-blue-100 text-blue-800' };
    case 'national_insider':
      return { text: 'Insider', color: 'bg-purple-100 text-purple-800' };
    case 'beat_writer':
      return { text: 'Beat Writer', color: 'bg-green-100 text-green-800' };
    case 'aggregator':
      return { text: 'Aggregator', color: 'bg-yellow-100 text-yellow-800' };
    default:
      return { text: 'Unverified', color: 'bg-gray-100 text-gray-600' };
  }
}

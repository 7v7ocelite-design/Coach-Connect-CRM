const SPORTSDATA_API_KEY = process.env.SPORTSDATA_API_KEY;
const BASE_URL = 'https://api.sportsdata.io/v3/cfb';

export interface SportsDataTeam {
  TeamID: number;
  Key: string;
  School: string;
  Name: string;
  Conference: string;
  Division: string;
  StadiumID: number;
}

export interface SportsDataPlayer {
  PlayerID: number;
  FirstName: string;
  LastName: string;
  Position: string;
  PositionCategory: string;
  Class: string;
  Height: number;
  Weight: number;
  Jersey: number;
  Team: string;
  TeamID: number;
  InjuryStatus: string | null;
  InjuryBodyPart: string | null;
  InjuryNotes: string | null;
  DepthOrder?: number;
}

export interface DepthChartEntry {
  TeamID: number;
  PlayerID: number;
  Name: string;
  Position: string;
  PositionCategory: string;
  DepthOrder: number;
}

export interface InjuryReport {
  PlayerID: number;
  FirstName: string;
  LastName: string;
  Team: string;
  TeamID: number;
  Position: string;
  InjuryStatus: string;
  InjuryBodyPart: string;
  InjuryNotes: string;
  InjuryStartDate: string | null;
}

async function fetchWithKey(endpoint: string): Promise<any> {
  if (!SPORTSDATA_API_KEY) {
    throw new Error('SPORTSDATA_API_KEY is not configured');
  }
  
  const url = `${BASE_URL}${endpoint}${endpoint.includes('?') ? '&' : '?'}key=${SPORTSDATA_API_KEY}`;
  
  const response = await fetch(url);
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`SportsData API error (${response.status}): ${errorText}`);
  }
  
  return response.json();
}

export async function getAllTeams(): Promise<SportsDataTeam[]> {
  return fetchWithKey('/scores/json/Teams');
}

export async function getTeamRoster(teamKey: string): Promise<SportsDataPlayer[]> {
  return fetchWithKey(`/scores/json/Players/${teamKey}`);
}

export async function getAllDepthCharts(): Promise<DepthChartEntry[]> {
  return fetchWithKey('/scores/json/DepthCharts');
}

export async function getInjuries(): Promise<InjuryReport[]> {
  return fetchWithKey('/scores/json/Injuries');
}

export async function getPlayerSeasonStats(season: number): Promise<any[]> {
  return fetchWithKey(`/stats/json/PlayerSeasonStats/${season}`);
}

export async function getTeamSeasonStats(season: number): Promise<any[]> {
  return fetchWithKey(`/stats/json/TeamSeasonStats/${season}`);
}

export async function testConnection(): Promise<{ success: boolean; teamCount?: number; error?: string }> {
  try {
    const teams = await getAllTeams();
    return { success: true, teamCount: teams.length };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export function normalizePosition(pos: string): string {
  const mapping: Record<string, string> = {
    'QB': 'QB',
    'RB': 'RB',
    'FB': 'RB',
    'WR': 'WR',
    'TE': 'TE',
    'OT': 'OL',
    'OG': 'OL',
    'C': 'OL',
    'OL': 'OL',
    'DE': 'DL',
    'DT': 'DL',
    'NT': 'DL',
    'DL': 'DL',
    'ILB': 'LB',
    'OLB': 'LB',
    'LB': 'LB',
    'CB': 'CB',
    'S': 'S',
    'FS': 'S',
    'SS': 'S',
    'DB': 'CB',
    'K': 'K',
    'P': 'P',
    'LS': 'LS',
    'ATH': 'ATH',
  };
  return mapping[pos] || pos;
}

# MAXIMIZE YOUR APIs - FULL INTEGRATION GUIDE
## Unlock the Full Power of Every API You're Paying For

---

## 🚨 CURRENT STATE: You're Using 20% of Your API Power

| API | Paying For | Currently Using | Could Be Using |
|-----|------------|-----------------|----------------|
| **SportsData.io** | $$$$ | ❌ Nothing? | Rosters, depth charts, injuries, stats |
| **Twitter** | $100/mo | Intel feed only | Portal auto-detection, coach tracking |
| **Google** | API Key | News feed? | Position needs scanner, school research |
| **Claude AI** | Per token | Research agent | Outreach generator, copilot, film analysis |

---

## 1️⃣ SPORTSDATA.IO INTEGRATION (THE GAME CHANGER)

### What You Get

```
GET https://api.sportsdata.io/v3/cfb/scores/json/Teams
→ All 130+ FBS teams + FCS teams

GET https://api.sportsdata.io/v3/cfb/scores/json/Players/{team}
→ Full roster for any team

GET https://api.sportsdata.io/v3/cfb/scores/json/DepthCharts
→ Depth charts showing starter/backup at every position

GET https://api.sportsdata.io/v3/cfb/scores/json/Injuries
→ All injured players (opportunity = injured starter)

GET https://api.sportsdata.io/v3/cfb/stats/json/PlayerSeasonStats/{season}
→ Player performance stats
```

### Implementation

```typescript
// server/lib/sportsdata-client.ts

const SPORTSDATA_API_KEY = process.env.SPORTSDATA_API_KEY;
const BASE_URL = 'https://api.sportsdata.io/v3/cfb';

interface SportsDataTeam {
  TeamID: number;
  Key: string;  // "MEM" for Memphis
  School: string;  // "Memphis"
  Name: string;  // "Tigers"
  Conference: string;
  Division: string;
  StadiumID: number;
}

interface SportsDataPlayer {
  PlayerID: number;
  FirstName: string;
  LastName: string;
  Position: string;
  PositionCategory: string;
  Class: string;  // "SR", "JR", "SO", "FR"
  Height: number;
  Weight: number;
  Jersey: number;
  Team: string;
  TeamID: number;
  InjuryStatus: string;
  InjuryBodyPart: string;
  InjuryNotes: string;
}

interface DepthChartEntry {
  TeamID: number;
  PlayerID: number;
  Name: string;
  Position: string;
  PositionCategory: string;
  DepthOrder: number;  // 1 = starter, 2 = backup, etc.
}

// Fetch all teams
export async function getAllTeams(): Promise<SportsDataTeam[]> {
  const response = await fetch(
    `${BASE_URL}/scores/json/Teams?key=${SPORTSDATA_API_KEY}`
  );
  return response.json();
}

// Fetch team roster
export async function getTeamRoster(teamKey: string): Promise<SportsDataPlayer[]> {
  const response = await fetch(
    `${BASE_URL}/scores/json/Players/${teamKey}?key=${SPORTSDATA_API_KEY}`
  );
  return response.json();
}

// Fetch all depth charts
export async function getAllDepthCharts(): Promise<DepthChartEntry[]> {
  const response = await fetch(
    `${BASE_URL}/scores/json/DepthCharts?key=${SPORTSDATA_API_KEY}`
  );
  return response.json();
}

// Fetch injuries
export async function getInjuries(): Promise<SportsDataPlayer[]> {
  const response = await fetch(
    `${BASE_URL}/scores/json/Injuries?key=${SPORTSDATA_API_KEY}`
  );
  return response.json();
}

// Fetch player season stats
export async function getPlayerSeasonStats(season: number): Promise<any[]> {
  const response = await fetch(
    `${BASE_URL}/stats/json/PlayerSeasonStats/${season}?key=${SPORTSDATA_API_KEY}`
  );
  return response.json();
}
```

### Auto-Detect Position Needs from Real Data

```typescript
// server/lib/sportsdata-position-analyzer.ts

import { 
  getAllTeams, 
  getTeamRoster, 
  getAllDepthCharts, 
  getInjuries 
} from './sportsdata-client';
import { db } from '../db';
import { schools, schoolPositionNeeds, schoolRosters } from '@shared/schema';
import { eq } from 'drizzle-orm';

interface PositionDepth {
  position: string;
  starters: number;
  backups: number;
  total: number;
  seniors: number;  // Graduating this year
  injured: number;
}

// Analyze roster depth and detect needs
export async function analyzeTeamNeeds(teamKey: string): Promise<PositionDepth[]> {
  const roster = await getTeamRoster(teamKey);
  const injuries = await getInjuries();
  
  // Group players by position
  const positionGroups: Record<string, SportsDataPlayer[]> = {};
  
  for (const player of roster) {
    const pos = normalizePosition(player.Position);
    if (!positionGroups[pos]) positionGroups[pos] = [];
    positionGroups[pos].push(player);
  }
  
  // Analyze each position
  const analysis: PositionDepth[] = [];
  
  for (const [position, players] of Object.entries(positionGroups)) {
    const seniors = players.filter(p => p.Class === 'SR' || p.Class === 'GR').length;
    const injured = players.filter(p => 
      injuries.some(i => i.PlayerID === p.PlayerID && i.InjuryStatus !== 'Out')
    ).length;
    
    analysis.push({
      position,
      starters: players.filter(p => p.DepthOrder === 1).length,
      backups: players.filter(p => p.DepthOrder > 1).length,
      total: players.length,
      seniors,
      injured,
    });
  }
  
  return analysis;
}

// Convert analysis to position needs
export async function generatePositionNeedsFromRoster(schoolId: string, teamKey: string): Promise<void> {
  const analysis = await analyzeTeamNeeds(teamKey);
  
  for (const pos of analysis) {
    let needLevel: 'critical' | 'high' | 'medium' | 'low' | null = null;
    let reason = '';
    let confidence = 0;
    
    // CRITICAL: Only 1-2 players at position
    if (pos.total <= 2) {
      needLevel = 'critical';
      reason = `Only ${pos.total} scholarship players at ${pos.position}`;
      confidence = 95;
    }
    // HIGH: Starter is senior (graduating)
    else if (pos.seniors >= 1 && pos.starters <= pos.seniors) {
      needLevel = 'high';
      reason = `Starter graduating - ${pos.seniors} senior(s) at ${pos.position}`;
      confidence = 90;
    }
    // HIGH: Starter is injured long-term
    else if (pos.injured >= 1) {
      needLevel = 'high';
      reason = `${pos.injured} player(s) injured at ${pos.position}`;
      confidence = 85;
    }
    // MEDIUM: Thin depth (3 or fewer)
    else if (pos.total <= 3) {
      needLevel = 'medium';
      reason = `Limited depth at ${pos.position} (${pos.total} players)`;
      confidence = 70;
    }
    // MEDIUM: Multiple seniors
    else if (pos.seniors >= 2) {
      needLevel = 'medium';
      reason = `${pos.seniors} seniors graduating at ${pos.position}`;
      confidence = 75;
    }
    
    // Insert/update need if detected
    if (needLevel) {
      await db.insert(schoolPositionNeeds).values({
        schoolId,
        position: pos.position,
        needLevel,
        spotsAvailable: Math.max(1, pos.seniors),
        reason,
        source: 'sportsdata',
        confidenceScore: confidence,
        aiExtracted: false,  // This is real data, not AI
        verified: true,  // Real data = verified
        detectedAt: new Date(),
        expiresAt: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000), // 6 months
      }).onConflictDoUpdate({
        target: [schoolPositionNeeds.schoolId, schoolPositionNeeds.position],
        set: {
          needLevel,
          spotsAvailable: Math.max(1, pos.seniors),
          reason,
          confidenceScore: confidence,
          detectedAt: new Date(),
        },
      });
    }
  }
}

function normalizePosition(pos: string): string {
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
  };
  return mapping[pos] || pos;
}

// Sync all teams (run daily)
export async function syncAllTeamNeeds(): Promise<void> {
  const teams = await getAllTeams();
  
  for (const team of teams) {
    // Find matching school in our database
    const school = await db.query.schools.findFirst({
      where: eq(schools.name, team.School),
    });
    
    if (school) {
      console.log(`Analyzing ${team.School}...`);
      await generatePositionNeedsFromRoster(school.id, team.Key);
      
      // Rate limit
      await new Promise(r => setTimeout(r, 500));
    }
  }
  
  console.log('Team needs sync complete');
}
```

### Sync Rosters to Your Database

```typescript
// server/lib/sportsdata-roster-sync.ts

import { getAllTeams, getTeamRoster, getAllDepthCharts } from './sportsdata-client';
import { db } from '../db';
import { schools, schoolRosters } from '@shared/schema';
import { eq } from 'drizzle-orm';

export async function syncTeamRoster(schoolId: string, teamKey: string): Promise<void> {
  const roster = await getTeamRoster(teamKey);
  const depthCharts = await getAllDepthCharts();
  
  // Get depth order for this team
  const teamDepth = depthCharts.filter(d => d.Team === teamKey);
  
  // Clear old roster data
  await db.delete(schoolRosters).where(eq(schoolRosters.schoolId, schoolId));
  
  // Insert new roster
  for (const player of roster) {
    const depth = teamDepth.find(d => d.PlayerID === player.PlayerID);
    
    await db.insert(schoolRosters).values({
      schoolId,
      position: normalizePosition(player.Position),
      depthOrder: depth?.DepthOrder || 99,
      playerName: `${player.FirstName} ${player.LastName}`,
      jerseyNumber: player.Jersey,
      year: player.Class,
      isGraduating: player.Class === 'SR' || player.Class === 'GR',
      scholarship: true,  // Assuming all are scholarship
      season: 2024,
    });
  }
}

export async function syncAllRosters(): Promise<void> {
  const teams = await getAllTeams();
  
  for (const team of teams) {
    const school = await db.query.schools.findFirst({
      where: eq(schools.name, team.School),
    });
    
    if (school) {
      console.log(`Syncing roster for ${team.School}...`);
      await syncTeamRoster(school.id, team.Key);
      await new Promise(r => setTimeout(r, 300));
    }
  }
}
```

### Injury-Based Opportunities

```typescript
// server/lib/injury-opportunities.ts

import { getInjuries } from './sportsdata-client';
import { db } from '../db';
import { schools, schoolPositionNeeds } from '@shared/schema';

export async function detectInjuryOpportunities(): Promise<void> {
  const injuries = await getInjuries();
  
  // Filter to significant injuries (Out, Doubtful)
  const significantInjuries = injuries.filter(i => 
    i.InjuryStatus === 'Out' || 
    i.InjuryStatus === 'Doubtful' ||
    i.InjuryNotes?.toLowerCase().includes('season')
  );
  
  for (const injury of significantInjuries) {
    const school = await db.query.schools.findFirst({
      where: eq(schools.name, injury.Team),
    });
    
    if (!school) continue;
    
    const position = normalizePosition(injury.Position);
    const isSeasonEnding = injury.InjuryNotes?.toLowerCase().includes('season');
    
    await db.insert(schoolPositionNeeds).values({
      schoolId: school.id,
      position,
      needLevel: isSeasonEnding ? 'critical' : 'high',
      spotsAvailable: 1,
      reason: `${injury.FirstName} ${injury.LastName} injured (${injury.InjuryBodyPart})`,
      source: 'sportsdata',
      confidenceScore: 90,
      verified: true,
      playerName: `${injury.FirstName} ${injury.LastName}`,
      detectedAt: new Date(),
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    }).onConflictDoNothing();
  }
}
```

---

## 2️⃣ TWITTER API - PORTAL DETECTION (Enhanced)

You already have Twitter for Intel. Let's add **automatic portal detection**:

```typescript
// server/lib/twitter-portal-detector.ts

import { TwitterApi } from 'twitter-api-v2';
import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schools, schoolPositionNeeds, portalEntries } from '@shared/schema';

const twitter = new TwitterApi(process.env.TWITTER_BEARER_TOKEN!);
const anthropic = new Anthropic();

// Accounts that break portal news
const PORTAL_ACCOUNTS = [
  '247SportsPortal',
  'On3sports',
  'RivalsPortal',
  'TransferPortal',
  'CFaborwhat',
];

const PORTAL_EXTRACTION_PROMPT = `Extract transfer portal information from this tweet.

Return JSON:
{
  "type": "entry" | "commit" | "withdrawal" | null,
  "playerName": "string",
  "position": "QB|RB|WR|TE|OL|DL|LB|CB|S|K|P",
  "fromSchool": "string or null",
  "toSchool": "string or null",
  "confidence": 0-100
}

If not about transfer portal, return {"type": null}

Tweet: `;

export async function processPortalTweets(): Promise<void> {
  for (const account of PORTAL_ACCOUNTS) {
    try {
      // Get recent tweets from portal accounts
      const user = await twitter.v2.userByUsername(account);
      const tweets = await twitter.v2.userTimeline(user.data.id, {
        max_results: 20,
        'tweet.fields': ['created_at', 'text'],
      });
      
      for (const tweet of tweets.data.data || []) {
        await processPortalTweet(tweet);
      }
    } catch (error) {
      console.error(`Error processing ${account}:`, error);
    }
  }
}

async function processPortalTweet(tweet: { id: string; text: string }): Promise<void> {
  // Check if already processed
  const existing = await db.query.portalEntries.findFirst({
    where: eq(portalEntries.sourceUrl, `https://twitter.com/i/status/${tweet.id}`),
  });
  if (existing) return;
  
  // Extract with AI
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 200,
    messages: [{
      role: 'user',
      content: PORTAL_EXTRACTION_PROMPT + tweet.text
    }]
  });
  
  const extraction = JSON.parse(response.content[0].text);
  if (!extraction.type || extraction.confidence < 70) return;
  
  // Handle portal entry
  if (extraction.type === 'entry' && extraction.fromSchool) {
    const school = await findSchoolByName(extraction.fromSchool);
    if (!school) return;
    
    // Record portal entry
    await db.insert(portalEntries).values({
      playerName: extraction.playerName,
      position: extraction.position,
      previousSchool: extraction.fromSchool,
      entryDate: new Date(),
      status: 'in_portal',
      sourceUrl: `https://twitter.com/i/status/${tweet.id}`,
    });
    
    // Create position need
    await db.insert(schoolPositionNeeds).values({
      schoolId: school.id,
      position: extraction.position,
      needLevel: 'high',
      spotsAvailable: 1,
      reason: `${extraction.playerName} entered transfer portal`,
      source: 'twitter',
      sourceTweetId: tweet.id,
      confidenceScore: extraction.confidence,
      aiExtracted: true,
      playerName: extraction.playerName,
      detectedAt: new Date(),
    }).onConflictDoUpdate({
      target: [schoolPositionNeeds.schoolId, schoolPositionNeeds.position],
      set: {
        spotsAvailable: db.raw('spots_available + 1'),
        reason: `${extraction.playerName} entered transfer portal`,
        detectedAt: new Date(),
      },
    });
    
    console.log(`Portal detected: ${extraction.playerName} (${extraction.position}) from ${extraction.fromSchool}`);
  }
  
  // Handle portal commit
  if (extraction.type === 'commit' && extraction.toSchool) {
    const school = await findSchoolByName(extraction.toSchool);
    if (!school) return;
    
    // Update portal entry
    await db.update(portalEntries)
      .set({
        committedSchool: extraction.toSchool,
        committedDate: new Date(),
        status: 'committed',
      })
      .where(eq(portalEntries.playerName, extraction.playerName));
    
    // Reduce position need
    const need = await db.query.schoolPositionNeeds.findFirst({
      where: and(
        eq(schoolPositionNeeds.schoolId, school.id),
        eq(schoolPositionNeeds.position, extraction.position)
      ),
    });
    
    if (need && need.spotsAvailable > 1) {
      await db.update(schoolPositionNeeds)
        .set({ spotsAvailable: need.spotsAvailable - 1 })
        .where(eq(schoolPositionNeeds.id, need.id));
    } else if (need) {
      await db.delete(schoolPositionNeeds)
        .where(eq(schoolPositionNeeds.id, need.id));
    }
  }
}
```

---

## 3️⃣ GOOGLE API - NEWS SCANNER (Enhanced)

```typescript
// server/lib/google-news-scanner.ts

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schools, schoolPositionNeeds } from '@shared/schema';

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const GOOGLE_SEARCH_ENGINE_ID = process.env.GOOGLE_SEARCH_ENGINE_ID;
const anthropic = new Anthropic();

const NEWS_ANALYSIS_PROMPT = `Analyze this news for college football roster needs.

Look for:
- Players transferring out
- Players graduating
- Injuries (especially season-ending)
- Thin depth at positions
- Coaching mentions of needing players

Return JSON array:
[{
  "position": "WR",
  "needLevel": "critical|high|medium|low",
  "reason": "brief explanation",
  "confidence": 0-100
}]

If no needs found, return []

News about {{school}}:
`;

export async function scanSchoolNews(schoolName: string, schoolId: string): Promise<void> {
  // Search recent news
  const queries = [
    `"${schoolName}" football transfer portal`,
    `"${schoolName}" football roster depth`,
    `"${schoolName}" football injury report`,
  ];
  
  const allSnippets: string[] = [];
  
  for (const query of queries) {
    const url = `https://www.googleapis.com/customsearch/v1?key=${GOOGLE_API_KEY}&cx=${GOOGLE_SEARCH_ENGINE_ID}&q=${encodeURIComponent(query)}&dateRestrict=m1&num=5`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.items) {
      allSnippets.push(...data.items.map((i: any) => `${i.title}: ${i.snippet}`));
    }
  }
  
  if (allSnippets.length === 0) return;
  
  // Analyze with AI
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    messages: [{
      role: 'user',
      content: NEWS_ANALYSIS_PROMPT.replace('{{school}}', schoolName) + allSnippets.join('\n\n')
    }]
  });
  
  const needs = JSON.parse(response.content[0].text);
  
  for (const need of needs) {
    if (need.confidence < 60) continue;
    
    await db.insert(schoolPositionNeeds).values({
      schoolId,
      position: need.position,
      needLevel: need.needLevel,
      spotsAvailable: 1,
      reason: need.reason,
      source: 'news',
      confidenceScore: need.confidence,
      aiExtracted: true,
      detectedAt: new Date(),
      expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    }).onConflictDoUpdate({
      target: [schoolPositionNeeds.schoolId, schoolPositionNeeds.position],
      set: {
        reason: need.reason,
        confidenceScore: need.confidence,
        detectedAt: new Date(),
      },
    });
  }
}
```

---

## 4️⃣ CLAUDE AI - FULL FEATURE SET

### A. AI Coach Outreach Generator

```typescript
// server/lib/ai-outreach-generator.ts

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';

const anthropic = new Anthropic();

const OUTREACH_PROMPT = `You are helping a college football transfer portal athlete write an email to a coach.

ATHLETE PROFILE:
- Name: {{athleteName}}
- Position: {{position}}
- Current School: {{currentSchool}} ({{currentDivision}})
- Stats: {{stats}}
- GPA: {{gpa}}
- Eligibility: {{eligibility}} years remaining
- Film: {{filmLink}}

TARGET COACH:
- Name: {{coachName}}
- Title: {{coachTitle}}
- School: {{schoolName}} ({{schoolDivision}})
- Conference: {{conference}}

SCHOOL'S NEEDS:
{{positionNeeds}}

Write a personalized, professional email that:
1. Shows the athlete researched the program
2. Explains why they're a good fit
3. References the school's specific needs
4. Includes a clear call to action
5. Is under 200 words

Return JSON:
{
  "subject": "email subject line",
  "body": "email body"
}`;

export async function generateOutreachEmail(
  athleteId: string,
  coachId: string
): Promise<{ subject: string; body: string }> {
  // Get athlete profile
  const athlete = await db.query.userProfiles.findFirst({
    where: eq(userProfiles.userId, athleteId),
  });
  
  // Get coach and school info
  const coach = await db.query.coaches.findFirst({
    where: eq(coaches.id, coachId),
    with: { school: true },
  });
  
  // Get school's position needs
  const needs = await db.select()
    .from(schoolPositionNeeds)
    .where(eq(schoolPositionNeeds.schoolId, coach.school.id));
  
  const needsSummary = needs.length > 0
    ? needs.map(n => `- ${n.position}: ${n.needLevel} need (${n.reason})`).join('\n')
    : 'No specific needs detected';
  
  const prompt = OUTREACH_PROMPT
    .replace('{{athleteName}}', athlete.fullName || 'Athlete')
    .replace('{{position}}', athlete.position)
    .replace('{{currentSchool}}', athlete.currentSchool || 'Current School')
    .replace('{{currentDivision}}', athlete.currentDivision || '')
    .replace('{{stats}}', athlete.statsSummary || 'Stats not provided')
    .replace('{{gpa}}', athlete.gpa?.toString() || 'N/A')
    .replace('{{eligibility}}', athlete.eligibilityYears?.toString() || '?')
    .replace('{{filmLink}}', athlete.filmLink || 'Available upon request')
    .replace('{{coachName}}', `${coach.firstName} ${coach.lastName}`)
    .replace('{{coachTitle}}', coach.title || coach.assign)
    .replace('{{schoolName}}', coach.school.name)
    .replace('{{schoolDivision}}', coach.school.division)
    .replace('{{conference}}', coach.school.conference || '')
    .replace('{{positionNeeds}}', needsSummary);
  
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    messages: [{ role: 'user', content: prompt }]
  });
  
  return JSON.parse(response.content[0].text);
}
```

### B. AI Portal Copilot (Enhanced)

```typescript
// server/lib/ai-portal-copilot.ts

import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic();

const COPILOT_SYSTEM_PROMPT = `You are an expert college football recruiting advisor and transfer portal specialist.

You know:
- NCAA transfer portal rules and timelines
- Eligibility requirements by division
- NIL landscape and typical deals
- What coaches look for in transfers
- How to evaluate school fit
- Historical portal success patterns

Current athlete context:
{{athleteContext}}

Their matched opportunities:
{{opportunities}}

Be conversational, specific, and actionable. Reference real schools and data when possible.`;

export async function askPortalCopilot(
  userId: string,
  question: string
): Promise<string> {
  // Get athlete context
  const profile = await db.query.userProfiles.findFirst({
    where: eq(userProfiles.userId, userId),
  });
  
  // Get their matched opportunities
  const matches = await db.select({
    match: opportunityMatches,
    school: schools,
  })
  .from(opportunityMatches)
  .innerJoin(schools, eq(opportunityMatches.schoolId, schools.id))
  .where(eq(opportunityMatches.userProfileId, profile.id))
  .orderBy(desc(opportunityMatches.fitScore))
  .limit(10);
  
  const athleteContext = `
Position: ${profile.position}
Current School: ${profile.currentSchool} (${profile.currentDivision})
GPA: ${profile.gpa}
Eligibility: ${profile.eligibilityYears} years
Stats: ${profile.statsSummary}
Preferred Regions: ${profile.preferredRegions?.join(', ') || 'None specified'}
  `.trim();
  
  const opportunitiesContext = matches.map(m => 
    `${m.school.name} (${m.match.fitScore}% fit) - ${m.match.matchReasons?.[0] || 'Good match'}`
  ).join('\n');
  
  const systemPrompt = COPILOT_SYSTEM_PROMPT
    .replace('{{athleteContext}}', athleteContext)
    .replace('{{opportunities}}', opportunitiesContext);
  
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    system: systemPrompt,
    messages: [{ role: 'user', content: question }]
  });
  
  return response.content[0].text;
}
```

---

## 5️⃣ BACKGROUND JOB SCHEDULER

```typescript
// server/lib/data-sync-scheduler.ts

import cron from 'node-cron';
import { syncAllTeamNeeds, detectInjuryOpportunities } from './sportsdata-position-analyzer';
import { processPortalTweets } from './twitter-portal-detector';
import { scanTopSchoolsNews } from './google-news-scanner';

export function startDataSyncScheduler(): void {
  
  // Every 6 hours: Sync SportsData rosters and detect needs
  cron.schedule('0 */6 * * *', async () => {
    console.log('Running SportsData sync...');
    await syncAllTeamNeeds();
    await detectInjuryOpportunities();
  });
  
  // Every 30 minutes: Check Twitter for portal news
  cron.schedule('*/30 * * * *', async () => {
    console.log('Processing portal tweets...');
    await processPortalTweets();
  });
  
  // Every 12 hours: Scan Google News
  cron.schedule('0 */12 * * *', async () => {
    console.log('Scanning news for position needs...');
    await scanTopSchoolsNews(100);
  });
  
  console.log('Data sync scheduler started');
}
```

---

## 6️⃣ FINAL ARCHITECTURE

```
┌─────────────────────────────────────────────────────────────────────┐
│                        DATA SOURCES                                  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  SPORTSDATA.IO (Every 6 hours)                                      │
│  ├── Rosters → school_rosters table                                 │
│  ├── Depth Charts → Analyze thin positions                         │
│  ├── Injuries → Critical opportunities                              │
│  └── Stats → Athlete comparison                                     │
│                                                                      │
│  TWITTER API (Every 30 min)                                         │
│  ├── Portal accounts → Detect entries/commits                       │
│  └── Auto-create position needs when player leaves                  │
│                                                                      │
│  GOOGLE NEWS (Every 12 hours)                                       │
│  ├── School roster news → AI extraction                             │
│  └── Supplement other sources                                       │
│                                                                      │
│  COACHING CAROUSEL (Real-time)                                      │
│  └── Coach departures → Position group opportunities                │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  school_position_needs TABLE                         │
│  ├── Real data from SportsData (verified: true)                     │
│  ├── Twitter detections (source: 'twitter')                         │
│  ├── News extractions (source: 'news')                              │
│  └── Coaching changes (source: 'coaching_change')                   │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    OPPORTUNITY MATCHER                               │
│  Uses REAL position needs + athlete profile                         │
│  → 95% confidence matches from SportsData                           │
│  → 85% confidence matches from Twitter                              │
│  → 70% confidence matches from News                                 │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      AI FEATURES                                     │
│  ├── Outreach Generator → Personalized emails                       │
│  ├── Portal Copilot → 24/7 advisor                                  │
│  ├── School Fit Analysis → Detailed breakdowns                      │
│  └── Research Agent → Knowledge base answers                        │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 📊 API USAGE SUMMARY

| API | Frequency | Est. Monthly Cost |
|-----|-----------|-------------------|
| SportsData.io | 4x/day sync | Already paying |
| Twitter | 48x/day | ~$100/mo |
| Google Search | 200 queries/day | ~$30/mo |
| Claude AI | Per extraction | ~$50/mo |
| **TOTAL** | | **~$180/mo** |

---

## ✅ IMPLEMENTATION CHECKLIST

- [ ] Test SportsData.io API endpoints (rosters, depth charts, injuries)
- [ ] Build SportsData sync service
- [ ] Add injury-based opportunity detection
- [ ] Enhance Twitter portal detection
- [ ] Build Google News scanner
- [ ] Set up background job scheduler
- [ ] Build AI Outreach Generator
- [ ] Enhance Portal Copilot with real data
- [ ] Add admin dashboard for data quality monitoring

---

## 🎯 RESULT

**Athletes see REAL opportunities:**

```
YOUR OPPORTUNITIES (Updated 2 hours ago)

1. MEMPHIS (94% fit) ✓ VERIFIED
   📊 DATA: Only 3 WRs on scholarship roster
   🏥 INJURY: Starting WR out for season
   ⚡ Confidence: 95%

2. LIBERTY (89% fit)
   🐦 TWITTER: WR John Smith entered portal yesterday
   📰 NEWS: "Flames looking to add receiver depth"
   ⚡ Confidence: 87%

3. UCF (85% fit) ✓ VERIFIED
   📊 DATA: 2 senior WRs graduating
   ⚡ Confidence: 90%
```

**This is a REAL product, powered by REAL data.** 🏈

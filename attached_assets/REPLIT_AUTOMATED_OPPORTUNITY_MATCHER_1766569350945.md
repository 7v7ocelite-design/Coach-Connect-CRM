# AUTOMATED AI-POWERED OPPORTUNITY MATCHER
## Real Data, Real Results - No Manual Entry Required

---

## THE PROBLEM

We can't manually track position needs for 1,000+ schools. We need an **automated system** that:

1. **Monitors real sources** (Twitter, News) for roster changes
2. **Uses AI to extract** position needs from unstructured data
3. **Automatically updates** the `school_position_needs` table
4. **Powers the matcher** with accurate, real-time data

---

## THE SOLUTION: 3-Source Automated Pipeline

```
┌─────────────────────────────────────────────────────────────────┐
│                    AUTOMATED POSITION NEEDS                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  SOURCE 1: TWITTER API                                          │
│  ├── Monitor @247SportsPortal, @On3sports, @TransferPortal      │
│  ├── Detect: "Player X (WR) enters portal from Memphis"         │
│  └── AI Extract: Memphis now needs WR                           │
│                                                                  │
│  SOURCE 2: GOOGLE NEWS API                                       │
│  ├── Search: "{school name} football transfer portal"           │
│  ├── Search: "{school name} football roster depth chart"        │
│  └── AI Extract: Position needs from articles                   │
│                                                                  │
│  SOURCE 3: COACHING CAROUSEL (You already have this!)           │
│  ├── When position coach leaves → that position group weakens   │
│  └── AI Infer: New coach may recruit for that position          │
│                                                                  │
│                         ↓                                        │
│              school_position_needs TABLE                         │
│                         ↓                                        │
│              OPPORTUNITY MATCHER                                 │
│                         ↓                                        │
│              Athletes see REAL opportunities                     │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## IMPLEMENTATION

### 1. DATABASE: Add Source Tracking

```sql
-- Update school_position_needs to track data source
ALTER TABLE school_position_needs 
ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'manual',  -- 'twitter', 'news', 'coaching_change', 'manual'
ADD COLUMN IF NOT EXISTS source_url TEXT,
ADD COLUMN IF NOT EXISTS source_tweet_id TEXT,
ADD COLUMN IF NOT EXISTS confidence_score INTEGER DEFAULT 50,  -- 0-100
ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS player_name TEXT,  -- Player who left (creating the need)
ADD COLUMN IF NOT EXISTS detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Index for finding unverified needs
CREATE INDEX IF NOT EXISTS idx_needs_unverified ON school_position_needs(verified) WHERE verified = FALSE;
CREATE INDEX IF NOT EXISTS idx_needs_source ON school_position_needs(source);
```

---

### 2. TWITTER PORTAL MONITOR

Extend your existing Twitter Intel system to detect portal entries:

```typescript
// server/lib/portal-twitter-monitor.ts

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schools, schoolPositionNeeds, portalEntries } from '@shared/schema';
import { eq, ilike } from 'drizzle-orm';

const anthropic = new Anthropic();

// Twitter accounts that post portal news
const PORTAL_ACCOUNTS = [
  '247SportsPortal',
  'On3sports', 
  'TransferPortal',
  'RivalsPortal',
  'ESPNRittenberg',
  'PeteThamel',
  'maborwhat',
  'chris_hummer',
  'max_olson',
  'BruceFeldworthy',
];

interface PortalExtraction {
  type: 'portal_entry' | 'portal_commit' | 'portal_withdrawal';
  playerName: string;
  position: string;  // 'QB', 'WR', 'CB', etc.
  fromSchool: string | null;
  toSchool: string | null;
  confidence: number;  // 0-100
}

// AI extraction prompt for portal tweets
const PORTAL_EXTRACTION_PROMPT = `You are analyzing a tweet about the college football transfer portal.

Extract the following information if present:
1. type: Is this a "portal_entry" (player entering portal), "portal_commit" (player committing to new school), or "portal_withdrawal" (player withdrawing from portal)?
2. playerName: The player's full name
3. position: Their position (use standard abbreviations: QB, RB, WR, TE, OL, DL, LB, CB, S, K, P)
4. fromSchool: The school they are leaving (for portal_entry) or left (for portal_commit)
5. toSchool: The school they are committing to (for portal_commit only)
6. confidence: Your confidence in this extraction (0-100)

IMPORTANT RULES:
- Position must be a standard abbreviation. If the tweet says "wide receiver" return "WR"
- If position is not mentioned, try to infer from context or return null
- School names should match official names (e.g., "USC" not "Southern Cal")
- Only extract if this is clearly about the transfer portal

Respond ONLY with valid JSON in this format:
{
  "type": "portal_entry",
  "playerName": "John Smith",
  "position": "WR",
  "fromSchool": "Memphis",
  "toSchool": null,
  "confidence": 85
}

If this tweet is NOT about the transfer portal, respond with:
{"type": null}

Tweet to analyze:
`;

export async function processPortalTweet(tweet: {
  id: string;
  text: string;
  authorUsername: string;
  createdAt: string;
}): Promise<PortalExtraction | null> {
  try {
    // Use Claude to extract portal information
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 500,
      messages: [
        {
          role: 'user',
          content: PORTAL_EXTRACTION_PROMPT + tweet.text
        }
      ]
    });

    const content = response.content[0];
    if (content.type !== 'text') return null;

    const extraction = JSON.parse(content.text) as PortalExtraction;
    
    if (!extraction.type) return null;
    
    return extraction;
  } catch (error) {
    console.error('Error processing portal tweet:', error);
    return null;
  }
}

export async function handlePortalEntry(
  extraction: PortalExtraction,
  tweet: { id: string; text: string }
): Promise<void> {
  if (extraction.type !== 'portal_entry' || !extraction.fromSchool || !extraction.position) {
    return;
  }

  // 1. Find the school in our database
  const school = await db.query.schools.findFirst({
    where: ilike(schools.name, `%${extraction.fromSchool}%`),
  });

  if (!school) {
    console.log(`School not found: ${extraction.fromSchool}`);
    return;
  }

  // 2. Record the portal entry
  await db.insert(portalEntries).values({
    playerName: extraction.playerName,
    position: extraction.position,
    previousSchool: extraction.fromSchool,
    previousDivision: school.division,
    entryDate: new Date(),
    status: 'in_portal',
    sourceUrl: `https://twitter.com/i/status/${tweet.id}`,
  }).onConflictDoNothing();

  // 3. Create/update position need for the school they LEFT
  await db.insert(schoolPositionNeeds).values({
    schoolId: school.id,
    position: extraction.position,
    needLevel: 'high',  // Player just left = high need
    spotsAvailable: 1,
    reason: 'transfer_out',
    source: 'twitter',
    sourceTweetId: tweet.id,
    sourceUrl: `https://twitter.com/i/status/${tweet.id}`,
    confidenceScore: extraction.confidence,
    aiExtracted: true,
    verified: false,
    playerName: extraction.playerName,
    detectedAt: new Date(),
    expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
  }).onConflictDoUpdate({
    target: [schoolPositionNeeds.schoolId, schoolPositionNeeds.position],
    set: {
      spotsAvailable: db.raw('school_position_needs.spots_available + 1'),
      needLevel: 'high',
      reason: 'transfer_out',
      playerName: extraction.playerName,
      detectedAt: new Date(),
    },
  });

  console.log(`Created position need: ${school.name} needs ${extraction.position} (${extraction.playerName} left)`);
}

export async function handlePortalCommit(
  extraction: PortalExtraction,
  tweet: { id: string; text: string }
): Promise<void> {
  if (extraction.type !== 'portal_commit' || !extraction.toSchool || !extraction.position) {
    return;
  }

  // 1. Find the destination school
  const school = await db.query.schools.findFirst({
    where: ilike(schools.name, `%${extraction.toSchool}%`),
  });

  if (!school) {
    console.log(`School not found: ${extraction.toSchool}`);
    return;
  }

  // 2. Update portal entry status
  await db.update(portalEntries)
    .set({
      committedSchool: extraction.toSchool,
      committedDate: new Date(),
      status: 'committed',
    })
    .where(eq(portalEntries.playerName, extraction.playerName));

  // 3. REDUCE position need for the school they committed TO
  const existingNeed = await db.query.schoolPositionNeeds.findFirst({
    where: and(
      eq(schoolPositionNeeds.schoolId, school.id),
      eq(schoolPositionNeeds.position, extraction.position)
    ),
  });

  if (existingNeed && existingNeed.spotsAvailable > 0) {
    const newSpots = existingNeed.spotsAvailable - 1;
    
    if (newSpots <= 0) {
      // Delete the need - they filled it
      await db.delete(schoolPositionNeeds)
        .where(eq(schoolPositionNeeds.id, existingNeed.id));
    } else {
      // Reduce spots available
      await db.update(schoolPositionNeeds)
        .set({ 
          spotsAvailable: newSpots,
          needLevel: newSpots === 1 ? 'low' : existingNeed.needLevel,
        })
        .where(eq(schoolPositionNeeds.id, existingNeed.id));
    }
  }

  console.log(`Position filled: ${extraction.playerName} committed to ${school.name} as ${extraction.position}`);
}
```

---

### 3. GOOGLE NEWS POSITION NEEDS SCANNER

```typescript
// server/lib/news-position-scanner.ts

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schools, schoolPositionNeeds } from '@shared/schema';

const anthropic = new Anthropic();
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const GOOGLE_SEARCH_ENGINE_ID = process.env.GOOGLE_SEARCH_ENGINE_ID;

interface NewsPositionNeed {
  position: string;
  needLevel: 'critical' | 'high' | 'medium' | 'low';
  reason: string;
  confidence: number;
  sourceSnippet: string;
}

const NEWS_ANALYSIS_PROMPT = `You are analyzing a news article snippet about a college football program's roster.

Identify any position needs mentioned or implied. Look for:
- Players transferring OUT (creates a need)
- Players graduating (creates a need)  
- Injuries (creates temporary need)
- Coaches mentioning they're looking for players
- Thin depth at a position
- Multiple departures at same position

For each position need found, provide:
1. position: Standard abbreviation (QB, RB, WR, TE, OL, DL, LB, CB, S)
2. needLevel: "critical" (starter left, no replacement), "high" (significant loss), "medium" (depth concern), "low" (general recruiting)
3. reason: Brief explanation
4. confidence: 0-100 how confident you are this is a real need
5. sourceSnippet: The exact text that indicates this need

Respond ONLY with valid JSON array:
[
  {
    "position": "WR",
    "needLevel": "high",
    "reason": "Two receivers entered transfer portal",
    "confidence": 85,
    "sourceSnippet": "The Tigers lost both starting receivers to the portal this week"
  }
]

If no position needs are found, respond with: []

Article to analyze:
`;

export async function searchSchoolNews(schoolName: string): Promise<any[]> {
  const queries = [
    `${schoolName} football transfer portal 2024`,
    `${schoolName} football roster needs`,
    `${schoolName} football depth chart concerns`,
  ];

  const results: any[] = [];

  for (const query of queries) {
    try {
      const url = `https://www.googleapis.com/customsearch/v1?key=${GOOGLE_API_KEY}&cx=${GOOGLE_SEARCH_ENGINE_ID}&q=${encodeURIComponent(query)}&dateRestrict=m1&num=5`;
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.items) {
        results.push(...data.items.map((item: any) => ({
          title: item.title,
          snippet: item.snippet,
          link: item.link,
          source: item.displayLink,
        })));
      }
    } catch (error) {
      console.error(`Error searching for ${query}:`, error);
    }
  }

  return results;
}

export async function analyzeNewsForPositionNeeds(
  schoolName: string,
  newsItems: any[]
): Promise<NewsPositionNeed[]> {
  if (newsItems.length === 0) return [];

  // Combine snippets for analysis
  const combinedText = newsItems
    .map(item => `Source: ${item.source}\nTitle: ${item.title}\nSnippet: ${item.snippet}`)
    .join('\n\n---\n\n');

  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: `School: ${schoolName}\n\n${NEWS_ANALYSIS_PROMPT}\n${combinedText}`
        }
      ]
    });

    const content = response.content[0];
    if (content.type !== 'text') return [];

    return JSON.parse(content.text) as NewsPositionNeed[];
  } catch (error) {
    console.error('Error analyzing news:', error);
    return [];
  }
}

export async function scanSchoolForNeeds(schoolId: string, schoolName: string): Promise<void> {
  console.log(`Scanning news for ${schoolName}...`);

  // 1. Search Google News
  const newsItems = await searchSchoolNews(schoolName);
  
  if (newsItems.length === 0) {
    console.log(`No recent news found for ${schoolName}`);
    return;
  }

  // 2. Analyze with AI
  const needs = await analyzeNewsForPositionNeeds(schoolName, newsItems);
  
  if (needs.length === 0) {
    console.log(`No position needs detected for ${schoolName}`);
    return;
  }

  // 3. Insert into database
  for (const need of needs) {
    if (need.confidence < 50) continue; // Skip low confidence

    await db.insert(schoolPositionNeeds).values({
      schoolId,
      position: need.position,
      needLevel: need.needLevel,
      spotsAvailable: need.needLevel === 'critical' ? 2 : 1,
      reason: need.reason,
      source: 'news',
      sourceUrl: newsItems[0]?.link,
      confidenceScore: need.confidence,
      aiExtracted: true,
      verified: false,
      detectedAt: new Date(),
      expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days
    }).onConflictDoUpdate({
      target: [schoolPositionNeeds.schoolId, schoolPositionNeeds.position],
      set: {
        needLevel: need.needLevel,
        reason: need.reason,
        confidenceScore: need.confidence,
        detectedAt: new Date(),
      },
    });

    console.log(`Added need: ${schoolName} needs ${need.position} (${need.reason})`);
  }
}

// Scan all schools (run as background job)
export async function scanAllSchoolsForNeeds(): Promise<void> {
  const allSchools = await db.select().from(schools);
  
  console.log(`Scanning ${allSchools.length} schools for position needs...`);
  
  for (const school of allSchools) {
    await scanSchoolForNeeds(school.id, school.name);
    
    // Rate limit: wait 2 seconds between schools
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log('School scan complete');
}
```

---

### 4. COACHING CAROUSEL INTEGRATION

Leverage your existing coaching movement tracking:

```typescript
// server/lib/coaching-carousel-needs.ts

import { db } from '../db';
import { schoolPositionNeeds, schools } from '@shared/schema';
import { eq, ilike } from 'drizzle-orm';

// Map coach positions to player positions they recruit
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
  'Recruiting': [], // General recruiting, no specific position
};

interface CoachingMovement {
  coachName: string;
  fromSchool: string;
  toSchool: string | null;
  position: string;  // Coach's position (WR Coach, DC, etc.)
  movementType: 'departure' | 'hire' | 'promotion';
}

export async function handleCoachDeparture(movement: CoachingMovement): Promise<void> {
  if (movement.movementType !== 'departure') return;

  // Find the school the coach LEFT
  const school = await db.query.schools.findFirst({
    where: ilike(schools.name, `%${movement.fromSchool}%`),
  });

  if (!school) return;

  // Determine which player positions this affects
  const coachPos = normalizeCoachPosition(movement.position);
  const affectedPositions = COACH_TO_PLAYER_POSITIONS[coachPos] || [];

  if (affectedPositions.length === 0) return;

  // Create medium-level needs for these positions
  // (New coach may want to recruit "their guys")
  for (const position of affectedPositions) {
    await db.insert(schoolPositionNeeds).values({
      schoolId: school.id,
      position,
      needLevel: 'medium',
      spotsAvailable: 1,
      reason: `${movement.position} coach departed - new staff may recruit`,
      source: 'coaching_change',
      confidenceScore: 60,
      aiExtracted: true,
      verified: false,
      detectedAt: new Date(),
      expiresAt: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000), // 120 days
    }).onConflictDoNothing();
  }

  console.log(`Coach departure: ${movement.coachName} left ${movement.fromSchool}, added needs for ${affectedPositions.join(', ')}`);
}

export async function handleNewCoachHire(movement: CoachingMovement): Promise<void> {
  if (movement.movementType !== 'hire' || !movement.toSchool) return;

  // Find the school that HIRED the coach
  const school = await db.query.schools.findFirst({
    where: ilike(schools.name, `%${movement.toSchool}%`),
  });

  if (!school) return;

  // New coaches often want to bring in their own players
  const coachPos = normalizeCoachPosition(movement.position);
  const affectedPositions = COACH_TO_PLAYER_POSITIONS[coachPos] || [];

  for (const position of affectedPositions) {
    await db.insert(schoolPositionNeeds).values({
      schoolId: school.id,
      position,
      needLevel: 'medium',
      spotsAvailable: 1,
      reason: `New ${movement.position} coach hired - likely recruiting`,
      source: 'coaching_change',
      confidenceScore: 55,
      aiExtracted: true,
      verified: false,
      detectedAt: new Date(),
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
    }).onConflictDoNothing();
  }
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
  if (lower.includes('recruiting')) return 'Recruiting';
  
  return '';
}
```

---

### 5. BACKGROUND JOB SCHEDULER

```typescript
// server/lib/position-needs-scheduler.ts

import cron from 'node-cron';
import { scanAllSchoolsForNeeds } from './news-position-scanner';
import { processRecentPortalTweets } from './portal-twitter-monitor';

let isRunning = false;

export function startPositionNeedsScheduler(): void {
  // Run every 4 hours
  cron.schedule('0 */4 * * *', async () => {
    if (isRunning) {
      console.log('Position needs scan already running, skipping...');
      return;
    }

    isRunning = true;
    console.log('Starting automated position needs scan...');

    try {
      // 1. Process recent portal tweets
      await processRecentPortalTweets();
      
      // 2. Scan news for top 100 schools (FBS + top FCS)
      // Full scan would be too many API calls
      await scanTopSchoolsForNeeds(100);
      
    } catch (error) {
      console.error('Position needs scan error:', error);
    } finally {
      isRunning = false;
    }
  });

  console.log('Position needs scheduler started (runs every 4 hours)');
}

async function scanTopSchoolsForNeeds(limit: number): Promise<void> {
  const topSchools = await db.select()
    .from(schools)
    .where(
      or(
        ilike(schools.division, '%FBS%'),
        ilike(schools.division, '%Division I%'),
        ilike(schools.division, '%I-A%'),
      )
    )
    .limit(limit);

  for (const school of topSchools) {
    await scanSchoolForNeeds(school.id, school.name);
    await new Promise(resolve => setTimeout(resolve, 3000)); // Rate limit
  }
}

// Manual trigger for admin
export async function runPositionNeedsScanNow(): Promise<{ success: boolean; message: string }> {
  if (isRunning) {
    return { success: false, message: 'Scan already in progress' };
  }

  isRunning = true;
  
  try {
    await processRecentPortalTweets();
    await scanTopSchoolsForNeeds(50);
    return { success: true, message: 'Scan completed' };
  } catch (error) {
    return { success: false, message: error.message };
  } finally {
    isRunning = false;
  }
}
```

---

### 6. ADMIN API ENDPOINTS

```typescript
// server/routes/admin/position-needs.ts

import { Router } from 'express';
import { requireAdmin } from '../../middleware/auth';
import { runPositionNeedsScanNow } from '../../lib/position-needs-scheduler';
import { scanSchoolForNeeds } from '../../lib/news-position-scanner';
import { db } from '../../db';
import { schoolPositionNeeds, schools } from '@shared/schema';
import { eq, desc } from 'drizzle-orm';

const router = Router();

// GET /api/admin/position-needs - List all position needs
router.get('/api/admin/position-needs', requireAdmin, async (req, res) => {
  const needs = await db.select({
    need: schoolPositionNeeds,
    school: schools,
  })
  .from(schoolPositionNeeds)
  .leftJoin(schools, eq(schoolPositionNeeds.schoolId, schools.id))
  .orderBy(desc(schoolPositionNeeds.detectedAt))
  .limit(200);

  res.json({ needs });
});

// GET /api/admin/position-needs/stats - Statistics
router.get('/api/admin/position-needs/stats', requireAdmin, async (req, res) => {
  const stats = await db.execute(`
    SELECT 
      source,
      COUNT(*) as count,
      AVG(confidence_score) as avg_confidence,
      COUNT(*) FILTER (WHERE verified = true) as verified_count
    FROM school_position_needs
    GROUP BY source
  `);

  const byPosition = await db.execute(`
    SELECT 
      position,
      need_level,
      COUNT(*) as count
    FROM school_position_needs
    GROUP BY position, need_level
    ORDER BY count DESC
  `);

  res.json({ bySource: stats.rows, byPosition: byPosition.rows });
});

// POST /api/admin/position-needs/scan - Trigger manual scan
router.post('/api/admin/position-needs/scan', requireAdmin, async (req, res) => {
  const result = await runPositionNeedsScanNow();
  res.json(result);
});

// POST /api/admin/position-needs/scan-school - Scan specific school
router.post('/api/admin/position-needs/scan-school', requireAdmin, async (req, res) => {
  const { schoolId, schoolName } = req.body;
  
  if (!schoolId || !schoolName) {
    return res.status(400).json({ error: 'schoolId and schoolName required' });
  }

  await scanSchoolForNeeds(schoolId, schoolName);
  res.json({ success: true });
});

// PATCH /api/admin/position-needs/:id/verify - Mark as verified
router.patch('/api/admin/position-needs/:id/verify', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { verified } = req.body;

  await db.update(schoolPositionNeeds)
    .set({ verified })
    .where(eq(schoolPositionNeeds.id, id));

  res.json({ success: true });
});

// DELETE /api/admin/position-needs/:id - Delete a need
router.delete('/api/admin/position-needs/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;

  await db.delete(schoolPositionNeeds)
    .where(eq(schoolPositionNeeds.id, id));

  res.json({ success: true });
});

export default router;
```

---

### 7. UPDATED OPPORTUNITY MATCHER

Now the matcher uses REAL data:

```typescript
// server/lib/opportunity-matcher.ts

import { db } from '../db';
import { 
  schools, 
  schoolPositionNeeds, 
  opportunityMatches,
  userProfiles 
} from '@shared/schema';
import { eq, and, gte, isNull, or, desc } from 'drizzle-orm';

export async function generateMatchesForAthlete(userId: string) {
  // 1. Get athlete profile
  const profile = await db.query.userProfiles.findFirst({
    where: eq(userProfiles.userId, userId),
  });
  
  if (!profile || !profile.position) {
    throw new Error('Complete your profile with position to see opportunities');
  }

  // 2. Get REAL position needs from automated sources
  const needs = await db.select({
    need: schoolPositionNeeds,
    school: schools,
  })
  .from(schoolPositionNeeds)
  .innerJoin(schools, eq(schoolPositionNeeds.schoolId, schools.id))
  .where(
    and(
      eq(schoolPositionNeeds.position, profile.position),
      gte(schoolPositionNeeds.confidenceScore, 50), // Only confident matches
      or(
        isNull(schoolPositionNeeds.expiresAt),
        gte(schoolPositionNeeds.expiresAt, new Date())
      )
    )
  )
  .orderBy(desc(schoolPositionNeeds.confidenceScore));

  // 3. Calculate fit scores
  const matches = [];
  
  for (const { need, school } of needs) {
    const scores = {
      positionNeed: scorePositionNeed(need),
      levelFit: scoreLevelFit(profile.currentDivision, school.division),
      academicFit: scoreAcademicFit(profile.gpa, need.minGpa),
      geographicFit: scoreGeographicFit(profile.preferredRegions, school.state),
      schemeFit: 70, // Placeholder for now
    };
    
    const fitScore = calculateFitScore(scores);
    
    if (fitScore >= 50) {
      const reasons = generateMatchReasons(profile, school, need, scores);
      
      matches.push({
        userProfileId: profile.id,
        schoolId: school.id,
        position: profile.position,
        fitScore,
        positionNeedScore: scores.positionNeed,
        levelFitScore: scores.levelFit,
        academicFitScore: scores.academicFit,
        geographicFitScore: scores.geographicFit,
        schemeFitScore: scores.schemeFit,
        matchReasons: reasons,
        status: 'new',
      });
    }
  }
  
  // 4. Sort and save
  matches.sort((a, b) => b.fitScore - a.fitScore);
  
  // Clear old matches and insert new ones
  await db.delete(opportunityMatches)
    .where(eq(opportunityMatches.userProfileId, profile.id));

  for (const match of matches) {
    await db.insert(opportunityMatches).values(match);
  }
  
  return matches;
}

function scorePositionNeed(need: any): number {
  const needLevelScores = {
    'critical': 100,
    'high': 85,
    'medium': 60,
    'low': 40,
  };
  
  // Factor in confidence score
  const baseScore = needLevelScores[need.needLevel] || 50;
  const confidenceMultiplier = (need.confidenceScore || 50) / 100;
  
  return Math.round(baseScore * confidenceMultiplier);
}

function generateMatchReasons(profile: any, school: any, need: any, scores: any): string[] {
  const reasons = [];
  
  // Source-specific reasons
  if (need.source === 'twitter') {
    reasons.push(`🐦 PORTAL ALERT: ${need.playerName || 'Player'} left ${school.name}`);
  } else if (need.source === 'news') {
    reasons.push(`📰 NEWS: ${need.reason}`);
  } else if (need.source === 'coaching_change') {
    reasons.push(`🔄 COACHING CHANGE: ${need.reason}`);
  }
  
  // Need level
  if (need.needLevel === 'critical') {
    reasons.push(`🔥 CRITICAL: ${school.name} urgently needs ${profile.position}`);
  } else if (need.needLevel === 'high') {
    reasons.push(`📈 HIGH NEED: ${need.spotsAvailable} ${profile.position} spot(s) available`);
  }
  
  // Data freshness
  const daysAgo = Math.floor((Date.now() - new Date(need.detectedAt).getTime()) / (1000 * 60 * 60 * 24));
  if (daysAgo < 7) {
    reasons.push(`⚡ FRESH: Detected ${daysAgo === 0 ? 'today' : `${daysAgo} days ago`}`);
  }
  
  // Confidence
  if (need.confidenceScore >= 80) {
    reasons.push(`✅ HIGH CONFIDENCE (${need.confidenceScore}%)`);
  }
  
  // Level fit
  if (scores.levelFit >= 90) {
    reasons.push(`🎯 Great level fit: ${profile.currentDivision} → ${school.division}`);
  }
  
  // Academic
  if (scores.academicFit >= 85 && profile.gpa) {
    reasons.push(`📚 Your ${profile.gpa} GPA exceeds requirements`);
  }
  
  // Geographic
  if (scores.geographicFit >= 90) {
    reasons.push(`📍 ${school.city}, ${school.state} is in your preferred region`);
  }
  
  return reasons;
}

// ... rest of scoring functions same as before
```

---

### 8. DATA FLOW SUMMARY

```
AUTOMATED DATA SOURCES
━━━━━━━━━━━━━━━━━━━━━

1. TWITTER (Real-time)
   @247SportsPortal tweets "WR John Smith enters portal from Memphis"
   → AI extracts: player=John Smith, position=WR, school=Memphis
   → Creates: school_position_needs(Memphis, WR, high, "transfer_out")
   → Confidence: 85%

2. GOOGLE NEWS (Every 4 hours)
   Article: "Tigers lose two receivers to portal this week"
   → AI extracts: position=WR, need=high, reason="Two receivers left"
   → Creates/Updates: school_position_needs(Memphis, WR, high)
   → Confidence: 75%

3. COACHING CAROUSEL (On movement)
   Movement: "WR Coach leaves Memphis for Texas"
   → System infers: Memphis may need WR (new coach incoming)
   → Creates: school_position_needs(Memphis, WR, medium)
   → Confidence: 60%

MATCHER USES ALL SOURCES
━━━━━━━━━━━━━━━━━━━━━━━

Athlete: WR, D2, 3.0 GPA, wants Southeast

Match Results:
1. Memphis (91% fit)
   🐦 PORTAL ALERT: John Smith left Memphis
   📰 NEWS: Two receivers entered transfer portal
   ⚡ FRESH: Detected 2 days ago
   ✅ HIGH CONFIDENCE (85%)

2. Liberty (87% fit)
   📰 NEWS: Building depth at receiver
   📍 Virginia is in your preferred region
```

---

## ENVIRONMENT VARIABLES NEEDED

```env
# Already have these:
TWITTER_BEARER_TOKEN=xxx
GOOGLE_API_KEY=xxx
GOOGLE_SEARCH_ENGINE_ID=xxx
ANTHROPIC_API_KEY=xxx

# No new keys needed!
```

---

## API RATE LIMITS & COSTS

| Source | Rate Limit | Cost |
|--------|------------|------|
| Twitter API | 500K tweets/mo (Basic) | $100/mo |
| Google Custom Search | 100 queries/day free | $5/1000 after |
| Anthropic Claude | Pay per token | ~$0.01 per extraction |

**Estimated monthly cost for 500 schools:** ~$50-100/month

---

## TESTING

After implementation, verify:

```sql
-- Check automated needs were created
SELECT 
  source,
  COUNT(*) as count,
  AVG(confidence_score) as avg_confidence
FROM school_position_needs
WHERE ai_extracted = true
GROUP BY source;

-- See most recent detections
SELECT 
  s.name as school,
  spn.position,
  spn.need_level,
  spn.reason,
  spn.source,
  spn.confidence_score,
  spn.detected_at
FROM school_position_needs spn
JOIN schools s ON spn.school_id = s.id
ORDER BY spn.detected_at DESC
LIMIT 20;
```

---

## SUMMARY

| Component | What It Does | Source |
|-----------|--------------|--------|
| Portal Twitter Monitor | Detects portal entries/commits | Twitter API + Claude |
| News Position Scanner | Finds roster needs from articles | Google News + Claude |
| Coaching Carousel Hook | Infers needs from coach moves | Your existing data + logic |
| Background Scheduler | Runs every 4 hours automatically | node-cron |
| Admin Dashboard | View/verify/delete needs | New admin page |

**Result:** Real opportunities based on real data, updated automatically.

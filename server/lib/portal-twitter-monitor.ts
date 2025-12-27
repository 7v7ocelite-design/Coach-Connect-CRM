// @ts-nocheck
// @ts-nocheck
// @ts-nocheck
import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schoolPositionNeeds, portalEntries, schools } from '../../shared/schema';
import { eq, ilike } from 'drizzle-orm';
import { z } from 'zod';

const anthropic = new Anthropic();

const PortalExtractionSchema = z.object({
  type: z.enum(['portal_entry', 'portal_commit', 'portal_withdrawal']).nullable(),
  playerName: z.string().optional().default(''),
  position: z.string().optional().default(''),
  fromSchool: z.string().nullable().optional().default(null),
  toSchool: z.string().nullable().optional().default(null),
  confidence: z.number().min(0).max(100).optional().default(50),
});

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
  type: 'portal_entry' | 'portal_commit' | 'portal_withdrawal' | null;
  playerName: string;
  position: string;
  fromSchool: string | null;
  toSchool: string | null;
  confidence: number;
}

const PORTAL_EXTRACTION_PROMPT = `You are analyzing a tweet about the college football transfer portal.

Extract the following information if present:
1. type: Is this a "portal_entry" (player entering portal), "portal_commit" (player committing to new school), or "portal_withdrawal" (player withdrawing from portal)?
2. playerName: The player's full name
3. position: Their position (use standard abbreviations: QB, RB, WR, TE, OL, DL, LB, CB, S, K, P, ATH)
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

    let rawExtraction: any;
    try {
      rawExtraction = JSON.parse(content.text);
    } catch (parseError) {
      console.error('Failed to parse AI response as JSON:', content.text);
      return null;
    }

    const validated = PortalExtractionSchema.safeParse(rawExtraction);
    if (!validated.success) {
      console.error('AI response failed schema validation:', validated.error.errors);
      return null;
    }

    const extraction = validated.data as PortalExtraction;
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
): Promise<{ success: boolean; schoolName?: string; position?: string }> {
  if (extraction.type !== 'portal_entry' || !extraction.fromSchool || !extraction.position) {
    return { success: false };
  }

  const school = await db.select().from(schools)
    .where(ilike(schools.name, `%${extraction.fromSchool}%`))
    .limit(1);

  const schoolData = school[0];
  if (!schoolData) {
    console.log(`School not found: ${extraction.fromSchool}`);
    return { success: false };
  }

  try {
    await db.insert(portalEntries).values({
      playerName: extraction.playerName,
      position: extraction.position,
      previousSchool: extraction.fromSchool,
      previousDivision: schoolData.division,
      entryDate: new Date().toISOString().split('T')[0],
      status: 'in_portal',
      source: `https://twitter.com/i/status/${tweet.id}`,
    }).onConflictDoNothing();
  } catch (e) {
    console.log('Portal entry insert skipped (may already exist)');
  }

  await db.insert(schoolPositionNeeds).values({
    schoolId: schoolData.id,
    schoolName: schoolData.name,
    division: schoolData.division,
    state: schoolData.state,
    position: extraction.position,
    needLevel: 'high',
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
    expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    isActive: true,
  }).onConflictDoNothing();

  console.log(`Created position need: ${schoolData.name} needs ${extraction.position} (${extraction.playerName} left)`);
  return { success: true, schoolName: schoolData.name, position: extraction.position };
}

export async function handlePortalCommit(
  extraction: PortalExtraction,
  tweet: { id: string; text: string }
): Promise<{ success: boolean; schoolName?: string; position?: string }> {
  if (extraction.type !== 'portal_commit' || !extraction.toSchool || !extraction.position) {
    return { success: false };
  }

  const school = await db.select().from(schools)
    .where(ilike(schools.name, `%${extraction.toSchool}%`))
    .limit(1);

  const schoolData = school[0];
  if (!schoolData) {
    console.log(`School not found: ${extraction.toSchool}`);
    return { success: false };
  }

  try {
    await db.update(portalEntries)
      .set({
        newSchool: extraction.toSchool,
        status: 'committed',
      })
      .where(eq(portalEntries.playerName, extraction.playerName));
  } catch (e) {
    console.log('Portal entry update skipped');
  }

  const existingNeeds = await db.select().from(schoolPositionNeeds)
    .where(eq(schoolPositionNeeds.schoolId, schoolData.id))
    .where(eq(schoolPositionNeeds.position, extraction.position))
    .limit(1);

  const existingNeed = existingNeeds[0];
  if (existingNeed && existingNeed.spotsAvailable && existingNeed.spotsAvailable > 0) {
    const newSpots = existingNeed.spotsAvailable - 1;
    
    if (newSpots <= 0) {
      await db.delete(schoolPositionNeeds)
        .where(eq(schoolPositionNeeds.id, existingNeed.id));
    } else {
      await db.update(schoolPositionNeeds)
        .set({ 
          spotsAvailable: newSpots,
          needLevel: newSpots === 1 ? 'low' : existingNeed.needLevel,
        })
        .where(eq(schoolPositionNeeds.id, existingNeed.id));
    }
  }

  console.log(`Position filled: ${extraction.playerName} committed to ${schoolData.name} as ${extraction.position}`);
  return { success: true, schoolName: schoolData.name, position: extraction.position };
}

export async function fetchRecentPortalTweets(): Promise<any[]> {
  const bearerToken = process.env.TWITTER_BEARER_TOKEN;
  if (!bearerToken) {
    console.log('No Twitter Bearer Token configured');
    return [];
  }

  const tweets: any[] = [];
  
  for (const username of PORTAL_ACCOUNTS.slice(0, 3)) {
    try {
      const userUrl = `https://api.twitter.com/2/users/by/username/${username}`;
      const userRes = await fetch(userUrl, {
        headers: { 'Authorization': `Bearer ${bearerToken}` }
      });
      const userData = await userRes.json();
      
      if (!userData.data?.id) continue;
      
      const tweetsUrl = `https://api.twitter.com/2/users/${userData.data.id}/tweets?max_results=10&tweet.fields=created_at`;
      const tweetsRes = await fetch(tweetsUrl, {
        headers: { 'Authorization': `Bearer ${bearerToken}` }
      });
      const tweetsData = await tweetsRes.json();
      
      if (tweetsData.data) {
        tweets.push(...tweetsData.data.map((t: any) => ({
          id: t.id,
          text: t.text,
          authorUsername: username,
          createdAt: t.created_at,
        })));
      }
      
      await new Promise(r => setTimeout(r, 1000));
    } catch (e) {
      console.error(`Error fetching tweets from ${username}:`, e);
    }
  }
  
  return tweets;
}

export async function processRecentPortalTweets(): Promise<{
  processed: number;
  entries: number;
  commits: number;
}> {
  const tweets = await fetchRecentPortalTweets();
  let processed = 0, entries = 0, commits = 0;
  
  for (const tweet of tweets) {
    const extraction = await processPortalTweet(tweet);
    if (!extraction) continue;
    
    processed++;
    
    if (extraction.type === 'portal_entry') {
      const result = await handlePortalEntry(extraction, tweet);
      if (result.success) entries++;
    } else if (extraction.type === 'portal_commit') {
      const result = await handlePortalCommit(extraction, tweet);
      if (result.success) commits++;
    }
    
    await new Promise(r => setTimeout(r, 500));
  }
  
  return { processed, entries, commits };
}

export { PORTAL_ACCOUNTS };

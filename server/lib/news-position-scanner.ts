import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schools, schoolPositionNeeds } from '../../shared/schema';
import { eq, ilike, or } from 'drizzle-orm';

const anthropic = new Anthropic();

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
1. position: Standard abbreviation (QB, RB, WR, TE, OL, DL, LB, CB, S, ATH)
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
  const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
  const GOOGLE_SEARCH_ENGINE_ID = process.env.GOOGLE_SEARCH_ENGINE_ID;

  if (!GOOGLE_API_KEY || !GOOGLE_SEARCH_ENGINE_ID) {
    console.log('Google API credentials not configured');
    return [];
  }

  const queries = [
    `${schoolName} football transfer portal 2025`,
    `${schoolName} football roster needs`,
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

export async function scanSchoolForNeeds(schoolId: string, schoolName: string, division?: string | null, state?: string | null): Promise<{
  newsFound: number;
  needsAdded: number;
}> {
  console.log(`Scanning news for ${schoolName}...`);

  const newsItems = await searchSchoolNews(schoolName);
  
  if (newsItems.length === 0) {
    console.log(`No recent news found for ${schoolName}`);
    return { newsFound: 0, needsAdded: 0 };
  }

  const needs = await analyzeNewsForPositionNeeds(schoolName, newsItems);
  
  if (needs.length === 0) {
    console.log(`No position needs detected for ${schoolName}`);
    return { newsFound: newsItems.length, needsAdded: 0 };
  }

  let needsAdded = 0;
  for (const need of needs) {
    if (need.confidence < 50) continue;

    try {
      await db.insert(schoolPositionNeeds).values({
        schoolId,
        schoolName,
        division,
        state,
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
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        isActive: true,
      }).onConflictDoNothing();

      needsAdded++;
      console.log(`Added need: ${schoolName} needs ${need.position} (${need.reason})`);
    } catch (e) {
      console.log(`Need insert skipped for ${schoolName} ${need.position}`);
    }
  }

  return { newsFound: newsItems.length, needsAdded };
}

export async function scanAllSchoolsForNeeds(limit: number = 50): Promise<{
  schoolsScanned: number;
  totalNewsFound: number;
  totalNeedsAdded: number;
}> {
  const allSchools = await db.select()
    .from(schools)
    .where(
      or(
        ilike(schools.division, '%FBS%'),
        ilike(schools.division, '%Division I%'),
        ilike(schools.division, '%I-A%'),
      )
    )
    .limit(limit);
  
  console.log(`Scanning ${allSchools.length} schools for position needs...`);
  
  let totalNewsFound = 0, totalNeedsAdded = 0;
  
  for (const school of allSchools) {
    const result = await scanSchoolForNeeds(school.id, school.name, school.division, school.state);
    totalNewsFound += result.newsFound;
    totalNeedsAdded += result.needsAdded;
    
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log('School scan complete');
  return { schoolsScanned: allSchools.length, totalNewsFound, totalNeedsAdded };
}

export async function scanSingleSchool(schoolName: string): Promise<{
  success: boolean;
  newsFound: number;
  needsAdded: number;
  message: string;
}> {
  const school = await db.select().from(schools)
    .where(ilike(schools.name, `%${schoolName}%`))
    .limit(1);

  if (school.length === 0) {
    return { success: false, newsFound: 0, needsAdded: 0, message: `School not found: ${schoolName}` };
  }

  const result = await scanSchoolForNeeds(school[0].id, school[0].name, school[0].division, school[0].state);
  
  return {
    success: true,
    newsFound: result.newsFound,
    needsAdded: result.needsAdded,
    message: `Scanned ${school[0].name}: found ${result.newsFound} articles, added ${result.needsAdded} needs`
  };
}

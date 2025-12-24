import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { coaches, portalEntries, coachingChanges } from '@shared/schema';
import { eq, isNull, or, desc, sql, gte, and } from 'drizzle-orm';
import { googleSearch } from './google-search';
import { liveNewsService } from './live-news';

const anthropic = new Anthropic();

interface TwitterSearchResult {
  username: string;
  name: string;
  bio: string;
  verified: boolean;
  followersCount: number;
  profileUrl: string;
}

interface ResearchResult {
  coachId: string;
  coachName: string;
  schoolName: string;
  foundTwitter: string | null;
  confidence: number;
  reasoning: string;
  status: 'found' | 'not_found' | 'uncertain' | 'error';
}

export class ResearchAgent {
  private twitterBearerToken: string;
  
  constructor() {
    this.twitterBearerToken = process.env.TWITTER_BEARER_TOKEN || '';
  }

  async getCoachesMissingTwitter(limit: number = 50): Promise<any[]> {
    const coachesWithoutTwitter = await db.select()
      .from(coaches)
      .where(
        or(
          isNull(coaches.twitter),
          eq(coaches.twitter, ''),
          eq(coaches.twitter, '-')
        )
      )
      .limit(limit);
    
    return coachesWithoutTwitter;
  }

  async searchTwitterForCoach(coachName: string, schoolName: string): Promise<TwitterSearchResult[]> {
    const query = `${coachName} ${schoolName} football coach`;
    
    try {
      const response = await fetch(
        `https://api.twitter.com/2/users/search?query=${encodeURIComponent(query)}&user.fields=description,verified,public_metrics`,
        {
          headers: {
            'Authorization': `Bearer ${this.twitterBearerToken}`,
          },
        }
      );
      
      if (!response.ok) {
        console.error('[RESEARCH] Twitter search failed:', response.status);
        return [];
      }
      
      const data = await response.json();
      
      if (!data.data) return [];
      
      return data.data.map((user: any) => ({
        username: user.username,
        name: user.name,
        bio: user.description || '',
        verified: user.verified || false,
        followersCount: user.public_metrics?.followers_count || 0,
        profileUrl: `https://twitter.com/${user.username}`,
      }));
    } catch (error) {
      console.error('[RESEARCH] Twitter search error:', error);
      return [];
    }
  }

  async verifyTwitterAccount(
    coachName: string,
    schoolName: string,
    position: string,
    candidates: TwitterSearchResult[]
  ): Promise<{ username: string | null; confidence: number; reasoning: string }> {
    
    if (candidates.length === 0) {
      return { username: null, confidence: 0, reasoning: 'No candidates found in Twitter search' };
    }

    const prompt = `
You are verifying Twitter accounts for college football coaches.

**Coach to find:**
- Name: ${coachName}
- School: ${schoolName}
- Position: ${position || 'Unknown'}

**Twitter account candidates:**
${candidates.map((c, i) => `
${i + 1}. @${c.username}
   - Display Name: ${c.name}
   - Bio: ${c.bio || 'No bio'}
   - Followers: ${c.followersCount}
   - Verified: ${c.verified ? 'Yes' : 'No'}
`).join('\n')}

**Your task:**
Determine which account (if any) belongs to this coach. Consider:
1. Does the name match or closely match?
2. Does the bio mention the school or coaching?
3. Does the bio mention football or the position?
4. Is the follower count reasonable for a college coach?

**Respond in JSON format:**
{
  "selectedAccount": "@username" or null if none match,
  "confidence": 0.0 to 1.0,
  "reasoning": "Brief explanation"
}

Only select an account if you're reasonably confident (>0.7) it's the right person.
`;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        return { username: null, confidence: 0, reasoning: 'AI response error' };
      }

      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return { username: null, confidence: 0, reasoning: 'Could not parse AI response' };
      }

      const result = JSON.parse(jsonMatch[0]);
      return {
        username: result.selectedAccount?.replace('@', '') || null,
        confidence: result.confidence || 0,
        reasoning: result.reasoning || '',
      };
    } catch (error) {
      console.error('[RESEARCH] AI verification error:', error);
      return { username: null, confidence: 0, reasoning: 'AI verification failed' };
    }
  }

  async researchCoach(coach: any): Promise<ResearchResult> {
    const coachName = `${coach.firstName} ${coach.lastName}`.trim();
    
    console.log(`[RESEARCH] Searching for: ${coachName} at ${coach.schoolName}`);

    const candidates = await this.searchTwitterForCoach(coachName, coach.schoolName);
    
    if (candidates.length === 0) {
      return {
        coachId: coach.id,
        coachName,
        schoolName: coach.schoolName,
        foundTwitter: null,
        confidence: 0,
        reasoning: 'No Twitter accounts found matching search',
        status: 'not_found',
      };
    }

    const verification = await this.verifyTwitterAccount(
      coachName,
      coach.schoolName,
      coach.positionTitle,
      candidates
    );

    if (verification.username && verification.confidence >= 0.7) {
      return {
        coachId: coach.id,
        coachName,
        schoolName: coach.schoolName,
        foundTwitter: verification.username,
        confidence: verification.confidence,
        reasoning: verification.reasoning,
        status: 'found',
      };
    } else if (verification.username && verification.confidence >= 0.5) {
      return {
        coachId: coach.id,
        coachName,
        schoolName: coach.schoolName,
        foundTwitter: verification.username,
        confidence: verification.confidence,
        reasoning: verification.reasoning,
        status: 'uncertain',
      };
    }

    return {
      coachId: coach.id,
      coachName,
      schoolName: coach.schoolName,
      foundTwitter: null,
      confidence: verification.confidence,
      reasoning: verification.reasoning,
      status: 'not_found',
    };
  }

  async updateCoachTwitter(coachId: string, twitter: string): Promise<void> {
    await db.update(coaches)
      .set({ 
        twitter,
        updatedAt: new Date(),
      })
      .where(eq(coaches.id, coachId));
  }

  async runResearchBatch(limit: number = 20, autoUpdate: boolean = false): Promise<{
    processed: number;
    found: number;
    uncertain: number;
    notFound: number;
    results: ResearchResult[];
  }> {
    const coachesToResearch = await this.getCoachesMissingTwitter(limit);
    
    console.log(`[RESEARCH] Starting research on ${coachesToResearch.length} coaches`);
    
    const results: ResearchResult[] = [];
    let found = 0;
    let uncertain = 0;
    let notFound = 0;

    for (const coach of coachesToResearch) {
      try {
        const result = await this.researchCoach(coach);
        results.push(result);

        if (result.status === 'found') {
          found++;
          if (autoUpdate && result.foundTwitter) {
            await this.updateCoachTwitter(coach.id, result.foundTwitter);
            console.log(`[RESEARCH] Updated ${result.coachName} with @${result.foundTwitter}`);
          }
        } else if (result.status === 'uncertain') {
          uncertain++;
        } else {
          notFound++;
        }

        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        console.error(`[RESEARCH] Error researching ${coach.firstName} ${coach.lastName}:`, error);
        results.push({
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          schoolName: coach.schoolName,
          foundTwitter: null,
          confidence: 0,
          reasoning: 'Research error',
          status: 'error',
        });
      }
    }

    return {
      processed: coachesToResearch.length,
      found,
      uncertain,
      notFound,
      results,
    };
  }

  // ===== ENHANCED RESEARCH METHODS =====

  async findCoachContactInfo(coachName: string, schoolName: string): Promise<{
    twitter: { handle: string | null; confidence: number; source: string | null; verified: boolean };
    email: { address: string | null; confidence: number; source: string | null };
    staffPage: string | null;
  }> {
    console.log(`[RESEARCH] Finding contact info for ${coachName} at ${schoolName}`);

    const [twitterResult, emailResult, staffPage] = await Promise.all([
      googleSearch.findCoachTwitter(coachName, schoolName),
      googleSearch.findCoachEmail(coachName, schoolName),
      googleSearch.findSchoolStaffPage(schoolName),
    ]);

    let verified = false;
    if (twitterResult.twitter && this.twitterBearerToken) {
      try {
        const response = await fetch(
          `https://api.twitter.com/2/users/by/username/${twitterResult.twitter}?user.fields=verified,description,name`,
          { headers: { 'Authorization': `Bearer ${this.twitterBearerToken}` } }
        );
        if (response.ok) {
          const data = await response.json();
          verified = data.data?.verified || false;
        }
      } catch (e) {
        console.error('[RESEARCH] Twitter verification error:', e);
      }
    }

    return {
      twitter: {
        handle: twitterResult.twitter,
        confidence: twitterResult.confidence,
        source: twitterResult.source,
        verified,
      },
      email: {
        address: emailResult.email,
        confidence: emailResult.confidence,
        source: emailResult.source,
      },
      staffPage,
    };
  }

  async analyzePortalTrends(days: number = 7): Promise<{
    daily: { date: string; entries: number; commitments: number }[];
    byPosition: Record<string, number>;
    hotSchools: { name: string; count: number }[];
    velocity: { current: number; average: number; trend: 'up' | 'down' | 'stable' };
  }> {
    console.log(`[RESEARCH] Analyzing portal trends for ${days} days`);

    const daily: { date: string; entries: number; commitments: number }[] = [];
    const positionCounts: Record<string, number> = {};
    const schoolCounts: Record<string, number> = {};
    const now = new Date();

    for (let i = 0; i < days; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      try {
        const entries = await db.select()
          .from(portalEntries)
          .where(
            and(
              gte(portalEntries.entryDate, date),
              sql`${portalEntries.entryDate} < ${nextDate}`
            )
          );

        for (const entry of entries) {
          if (entry.position) {
            positionCounts[entry.position] = (positionCounts[entry.position] || 0) + 1;
          }
          if (entry.fromSchool) {
            schoolCounts[entry.fromSchool] = (schoolCounts[entry.fromSchool] || 0) + 1;
          }
        }

        const commitments = entries.filter(e => e.status === 'committed' || e.toSchool).length;
        daily.push({
          date: date.toISOString().split('T')[0],
          entries: entries.length,
          commitments,
        });
      } catch (error) {
        daily.push({ date: date.toISOString().split('T')[0], entries: 0, commitments: 0 });
      }
    }

    const liveStats = await liveNewsService.getLiveStats();
    if (daily.length > 0) {
      daily[0].entries = Math.max(daily[0].entries, liveStats.portalEntriesToday);
      daily[0].commitments = Math.max(daily[0].commitments, liveStats.commitmentsToday);
    }

    const hotSchools = Object.entries(schoolCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    if (hotSchools.length === 0 && liveStats.hotSchools.length > 0) {
      hotSchools.push(...liveStats.hotSchools);
    }

    const totalEntries = daily.reduce((sum, d) => sum + d.entries, 0);
    const avgDaily = totalEntries / days;
    const currentDay = daily[0]?.entries || 0;
    const trend = currentDay > avgDaily * 1.2 ? 'up' : currentDay < avgDaily * 0.8 ? 'down' : 'stable';

    return {
      daily,
      byPosition: positionCounts,
      hotSchools,
      velocity: { current: currentDay, average: Math.round(avgDaily), trend },
    };
  }

  async getCoachingChangeInsights(limit: number = 20): Promise<{
    changes: {
      school: string;
      type: 'hire' | 'departure' | 'promotion';
      coachName: string | null;
      title: string | null;
      source: string;
      sourceUrl: string;
      portalImpact: 'high' | 'medium' | 'low';
      timestamp: Date;
    }[];
    summary: {
      totalChanges: number;
      highImpact: number;
      recentHires: number;
      recentDepartures: number;
    };
  }> {
    console.log('[RESEARCH] Getting coaching change insights');

    const changes: any[] = [];

    try {
      const dbChanges = await db.select()
        .from(coachingChanges)
        .orderBy(desc(coachingChanges.fireDate))
        .limit(limit);

      for (const change of dbChanges) {
        const notes = (change.notes || '').toLowerCase();
        
        let changeType: 'hire' | 'departure' | 'promotion' = 'departure';
        if (notes.includes('hire') || notes.includes('named')) {
          changeType = 'hire';
        } else if (notes.includes('promot')) {
          changeType = 'promotion';
        }

        const impact: 'high' | 'medium' | 'low' = 'high';

        changes.push({
          school: change.school || 'Unknown',
          type: changeType,
          coachName: null,
          title: notes.slice(0, 50) || null,
          source: 'Database',
          sourceUrl: '',
          portalImpact: impact,
          timestamp: change.fireDate || new Date(),
        });
      }
    } catch (error) {
      console.error('[RESEARCH] DB coaching changes error:', error);
    }

    try {
      const googleNews = await googleSearch.searchCoachingNews();
      
      for (const news of googleNews.slice(0, 10)) {
        const text = (news.title + news.snippet).toLowerCase();
        
        let changeType: 'hire' | 'departure' | 'promotion' = 'hire';
        if (text.includes('leave') || text.includes('fired') || text.includes('resign')) {
          changeType = 'departure';
        }

        let impact: 'high' | 'medium' | 'low' = 'low';
        if (text.includes('head coach') || text.includes('fired')) {
          impact = 'high';
        } else if (text.includes('coordinator')) {
          impact = 'medium';
        }

        changes.push({
          school: this.extractSchoolName(news.title) || 'Multiple',
          type: changeType,
          coachName: null,
          title: news.title,
          source: new URL(news.link).hostname.replace('www.', ''),
          sourceUrl: news.link,
          portalImpact: impact,
          timestamp: new Date(),
        });
      }
    } catch (error) {
      console.error('[RESEARCH] Google coaching news error:', error);
    }

    changes.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    const result = changes.slice(0, limit);

    return {
      changes: result,
      summary: {
        totalChanges: result.length,
        highImpact: result.filter(c => c.portalImpact === 'high').length,
        recentHires: result.filter(c => c.type === 'hire').length,
        recentDepartures: result.filter(c => c.type === 'departure').length,
      },
    };
  }

  private extractSchoolName(title: string): string | null {
    const schools = [
      'Alabama', 'Ohio State', 'Georgia', 'Michigan', 'Texas', 'USC', 'LSU',
      'Oklahoma', 'Oregon', 'Penn State', 'Florida', 'Clemson', 'Notre Dame',
      'Tennessee', 'Miami', 'Colorado', 'Auburn', 'Arkansas', 'Wisconsin',
    ];
    for (const school of schools) {
      if (title.toLowerCase().includes(school.toLowerCase())) return school;
    }
    return null;
  }

  async runEnhancedResearch(options?: {
    contactLimit?: number;
    trendDays?: number;
    insightsLimit?: number;
  }): Promise<{
    portalTrends: any;
    coachingInsights: any;
    summary: { lastUpdated: Date };
  }> {
    const { trendDays = 7, insightsLimit = 20 } = options || {};

    console.log('[RESEARCH] Running enhanced research...');

    const [portalTrends, coachingInsights] = await Promise.all([
      this.analyzePortalTrends(trendDays),
      this.getCoachingChangeInsights(insightsLimit),
    ]);

    return {
      portalTrends,
      coachingInsights,
      summary: { lastUpdated: new Date() },
    };
  }
}

export const researchAgent = new ResearchAgent();

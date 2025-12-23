import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { coaches } from '@shared/schema';
import { eq, isNull, or } from 'drizzle-orm';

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
}

export const researchAgent = new ResearchAgent();

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schools, gmDiscovery, coaches } from '@shared/schema';
import { eq, isNull, notInArray } from 'drizzle-orm';

const anthropic = new Anthropic();

export class GMTwitterCrawler {
  private twitterBearerToken: string;
  
  constructor() {
    this.twitterBearerToken = process.env.TWITTER_BEARER_TOKEN || '';
  }

  async searchForSchoolGM(schoolName: string): Promise<{
    found: boolean;
    gmName?: string;
    gmTitle?: string;
    gmTwitter?: string;
    confidence: number;
    tweetUrl?: string;
    reasoning: string;
  }> {
    if (!this.twitterBearerToken) {
      return { found: false, confidence: 0, reasoning: 'Twitter API token not configured' };
    }

    const searchQueries = [
      `"${schoolName}" "general manager" football`,
      `"${schoolName}" "director of player personnel"`,
      `"${schoolName}" "director of football operations"`,
      `"${schoolName}" football "chief of staff"`,
    ];
    
    let allTweets: any[] = [];
    
    for (const query of searchQueries) {
      try {
        const response = await fetch(
          `https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=20&tweet.fields=author_id,created_at,text&expansions=author_id&user.fields=name,username,verified,description`,
          {
            headers: {
              'Authorization': `Bearer ${this.twitterBearerToken}`,
            },
          }
        );
        
        if (response.ok) {
          const data = await response.json();
          if (data.data) {
            allTweets.push(...data.data.map((t: any) => ({
              ...t,
              query,
              users: data.includes?.users || [],
            })));
          }
        }
        
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error(`[GM Crawler] Search error for "${query}":`, error);
      }
    }
    
    if (allTweets.length === 0) {
      return {
        found: false,
        confidence: 0,
        reasoning: 'No tweets found mentioning GM/personnel roles',
      };
    }
    
    const analysis = await this.analyzeGMTweets(schoolName, allTweets);
    
    return analysis;
  }

  async analyzeGMTweets(schoolName: string, tweets: any[]): Promise<{
    found: boolean;
    gmName?: string;
    gmTitle?: string;
    gmTwitter?: string;
    confidence: number;
    tweetUrl?: string;
    reasoning: string;
  }> {
    const tweetTexts = tweets.slice(0, 10).map((t, i) => 
      `Tweet ${i + 1}: "${t.text}"`
    ).join('\n\n');
    
    const prompt = `
You are identifying the General Manager or Director of Player Personnel for ${schoolName} football.

Analyze these tweets and determine:
1. Is there a clear GM/Personnel Director mentioned for ${schoolName}?
2. What is their full name?
3. What is their exact title?
4. What is their Twitter handle (if mentioned)?

Tweets:
${tweetTexts}

GM-equivalent titles include:
- General Manager
- Director of Player Personnel  
- Director of Football Operations
- Chief of Staff
- VP of Football Operations
- Director of Roster Management

Respond in JSON:
{
  "found": true/false,
  "gmName": "Full Name" or null,
  "gmTitle": "Exact Title" or null,
  "gmTwitter": "@handle" or null,
  "confidence": 0.0-1.0,
  "reasoning": "Brief explanation",
  "sourceTweetIndex": 1-10 (which tweet had the info)
}

Only return found=true if you're confident this is a real GM/personnel role, not just a mention.
`;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }],
      });
      
      const content = response.content[0];
      if (content.type !== 'text') {
        return { found: false, confidence: 0, reasoning: 'AI response error' };
      }
      
      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return { found: false, confidence: 0, reasoning: 'Could not parse AI response' };
      }
      
      const result = JSON.parse(jsonMatch[0]);
      
      if (result.found && result.sourceTweetIndex) {
        const sourceTweet = tweets[result.sourceTweetIndex - 1];
        if (sourceTweet) {
          result.tweetUrl = `https://twitter.com/i/status/${sourceTweet.id}`;
        }
      }
      
      return {
        found: result.found || false,
        gmName: result.gmName,
        gmTitle: result.gmTitle,
        gmTwitter: result.gmTwitter?.replace('@', ''),
        confidence: result.confidence || 0,
        tweetUrl: result.tweetUrl,
        reasoning: result.reasoning || '',
      };
    } catch (error) {
      console.error('[GM Crawler] AI analysis error:', error);
      return { found: false, confidence: 0, reasoning: 'AI analysis failed' };
    }
  }

  async crawlSchoolsForGMs(limit: number = 20): Promise<{
    processed: number;
    found: number;
    results: any[];
  }> {
    const schoolsWithGM = await db.selectDistinct({ name: coaches.schoolName })
      .from(coaches)
      .where(eq(coaches.isGM, true));
    
    const gmSchoolNames = schoolsWithGM.map(s => s.name).filter(Boolean) as string[];
    
    let schoolsToSearch = await db.select()
      .from(schools)
      .limit(limit);
    
    if (gmSchoolNames.length > 0) {
      schoolsToSearch = schoolsToSearch.filter(s => !gmSchoolNames.includes(s.name));
    }
    
    const results: any[] = [];
    let found = 0;
    
    for (const school of schoolsToSearch.slice(0, limit)) {
      console.log(`[GM Crawler] Searching for GM at ${school.name}...`);
      
      const result = await this.searchForSchoolGM(school.name);
      
      if (result.found && result.confidence >= 0.7) {
        found++;
        
        await db.insert(gmDiscovery).values({
          schoolId: school.id,
          schoolName: school.name,
          gmName: result.gmName,
          gmTitle: result.gmTitle,
          gmTwitter: result.gmTwitter,
          tweetUrl: result.tweetUrl,
          confidence: result.confidence,
          discoverySource: 'twitter',
          status: 'pending',
        });
      }
      
      results.push({
        school: school.name,
        ...result,
      });
      
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    return {
      processed: schoolsToSearch.length,
      found,
      results,
    };
  }
}

export const gmCrawler = new GMTwitterCrawler();

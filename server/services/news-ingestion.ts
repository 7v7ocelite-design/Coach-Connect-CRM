import Anthropic from "@anthropic-ai/sdk";
import NodeCache from "node-cache";
import { db } from "../db";
import { coachingNews, intelExtractions } from "@shared/schema";
import { eq, desc, and, gte, sql } from "drizzle-orm";

const anthropic = new Anthropic();
const newsCache = new NodeCache({ stdTTL: 300 }); // 5 min cache

// Twitter accounts to monitor for portal news
const TWITTER_ACCOUNTS = [
  { username: "PeteThamel", name: "Pete Thamel", division: "FBS" },
  { username: "MattHayesCFB", name: "Matt Hayes", division: "FBS" },
  { username: "BruceFeldmanCFB", name: "Bruce Feldman", division: "FBS" },
  { username: "RossDellenger", name: "Ross Dellenger", division: "FBS" },
  { username: "NicoleAuerbach", name: "Nicole Auerbach", division: "FBS" },
  { username: "On3Transfers", name: "On3 Portal", division: "FBS" },
  { username: "RivalsPortal", name: "Rivals Portal", division: "FBS" },
  { username: "FCS_Football", name: "FCS Football", division: "FCS" },
];

// Google search queries for different divisions
const SEARCH_QUERIES = {
  FBS: ["college football transfer portal", "FBS coaching changes 2025", "NCAA transfer portal news"],
  FCS: ["FCS football transfer portal", "FCS coaching changes", "Division 1-AA football news"],
  D2: ["NCAA Division 2 football transfer", "D2 football coaching changes"],
  D3: ["NCAA Division 3 football news", "D3 football coaching"],
};

interface TwitterUser {
  id: string;
  name: string;
  username: string;
}

interface Tweet {
  id: string;
  text: string;
  created_at?: string;
  author_id?: string;
}

interface TwitterResponse {
  data?: Tweet[];
  includes?: { users?: TwitterUser[] };
  meta?: { newest_id?: string; oldest_id?: string; result_count?: number };
}

interface GoogleSearchResult {
  title: string;
  link: string;
  snippet: string;
  pagemap?: { cse_image?: Array<{ src: string }> };
}

interface GoogleSearchResponse {
  items?: GoogleSearchResult[];
  searchInformation?: { totalResults: string };
}

interface ProcessedNewsItem {
  headline: string;
  summary: string;
  source: string;
  sourceUrl?: string;
  division: string;
  newsType: string;
  imageUrl?: string;
  tweetId?: string;
  confidence: number;
}

export class NewsIngestionService {
  private twitterBearerToken: string;
  private googleApiKey: string;
  private googleSearchEngineId: string;

  constructor() {
    this.twitterBearerToken = process.env.TWITTER_BEARER_TOKEN || "";
    this.googleApiKey = process.env.GOOGLE_API_KEY || "";
    this.googleSearchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID || "";
  }

  // Fetch tweets from a specific user
  async fetchTwitterTimeline(username: string): Promise<Tweet[]> {
    if (!this.twitterBearerToken) {
      console.log("[NewsIngestion] No Twitter bearer token configured");
      return [];
    }

    try {
      // First get user ID
      const userResponse = await fetch(
        `https://api.twitter.com/2/users/by/username/${username}`,
        {
          headers: { Authorization: `Bearer ${this.twitterBearerToken}` },
        }
      );

      if (!userResponse.ok) {
        console.log(`[NewsIngestion] Failed to fetch user ${username}: ${userResponse.status}`);
        return [];
      }

      const userData = await userResponse.json();
      const userId = userData.data?.id;

      if (!userId) {
        console.log(`[NewsIngestion] No user ID found for ${username}`);
        return [];
      }

      // Then get recent tweets
      const tweetsResponse = await fetch(
        `https://api.twitter.com/2/users/${userId}/tweets?max_results=10&tweet.fields=created_at,text`,
        {
          headers: { Authorization: `Bearer ${this.twitterBearerToken}` },
        }
      );

      if (!tweetsResponse.ok) {
        console.log(`[NewsIngestion] Failed to fetch tweets for ${username}: ${tweetsResponse.status}`);
        return [];
      }

      const tweetsData: TwitterResponse = await tweetsResponse.json();
      return tweetsData.data || [];
    } catch (error) {
      console.error(`[NewsIngestion] Twitter API error for ${username}:`, error);
      return [];
    }
  }

  // Search Twitter for portal-related content
  async searchTwitter(query: string): Promise<Tweet[]> {
    if (!this.twitterBearerToken) {
      return [];
    }

    try {
      const encodedQuery = encodeURIComponent(`${query} -is:retweet lang:en`);
      const response = await fetch(
        `https://api.twitter.com/2/tweets/search/recent?query=${encodedQuery}&max_results=20&tweet.fields=created_at,author_id&expansions=author_id`,
        {
          headers: { Authorization: `Bearer ${this.twitterBearerToken}` },
        }
      );

      if (!response.ok) {
        console.log(`[NewsIngestion] Twitter search failed: ${response.status}`);
        return [];
      }

      const data: TwitterResponse = await response.json();
      return data.data || [];
    } catch (error) {
      console.error("[NewsIngestion] Twitter search error:", error);
      return [];
    }
  }

  // Fetch articles from Google Custom Search
  async searchGoogle(query: string, division: string): Promise<GoogleSearchResult[]> {
    if (!this.googleApiKey || !this.googleSearchEngineId) {
      console.log("[NewsIngestion] Google API not configured");
      return [];
    }

    try {
      const encodedQuery = encodeURIComponent(query);
      const url = `https://www.googleapis.com/customsearch/v1?key=${this.googleApiKey}&cx=${this.googleSearchEngineId}&q=${encodedQuery}&num=5&dateRestrict=d7`;

      const response = await fetch(url);
      if (!response.ok) {
        console.log(`[NewsIngestion] Google search failed: ${response.status}`);
        return [];
      }

      const data: GoogleSearchResponse = await response.json();
      return data.items || [];
    } catch (error) {
      console.error("[NewsIngestion] Google search error:", error);
      return [];
    }
  }

  // Process content through Claude AI to extract intel
  async processWithAI(content: string, source: string, division: string): Promise<ProcessedNewsItem | null> {
    try {
      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: `Analyze this college football news content and extract key information.

Content: "${content}"
Source: ${source}
Division Hint: ${division}

Respond with JSON containing:
{
  "isRelevant": boolean (true if about transfer portal, coaching changes, or recruiting),
  "headline": string (concise headline, max 100 chars),
  "summary": string (2-3 sentence summary),
  "division": "FBS" | "FCS" | "D2" | "D3" | "Unknown",
  "newsType": "transfer" | "coaching_change" | "commitment" | "decommitment" | "general",
  "entities": {
    "players": string[],
    "coaches": string[],
    "schools": string[]
  },
  "confidence": number (0-1, how confident you are this is relevant portal news)
}

Only respond with valid JSON.`,
          },
        ],
      });

      const textBlock = response.content.find((block) => block.type === "text");
      if (!textBlock || textBlock.type !== "text") return null;

      // Strip markdown code blocks if present
      let jsonText = textBlock.text.trim();
      if (jsonText.startsWith("```json")) {
        jsonText = jsonText.slice(7);
      } else if (jsonText.startsWith("```")) {
        jsonText = jsonText.slice(3);
      }
      if (jsonText.endsWith("```")) {
        jsonText = jsonText.slice(0, -3);
      }
      jsonText = jsonText.trim();

      const parsed = JSON.parse(jsonText);
      if (!parsed.isRelevant || parsed.confidence < 0.6) return null;

      return {
        headline: parsed.headline,
        summary: parsed.summary,
        source,
        division: parsed.division || division,
        newsType: parsed.newsType || "general",
        confidence: parsed.confidence,
      };
    } catch (error) {
      console.error("[NewsIngestion] AI processing error:", error);
      return null;
    }
  }

  // Check if news item already exists (deduplication)
  async isDuplicate(headline: string, sourceUrl?: string): Promise<boolean> {
    try {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      // Check coaching_news table
      const existing = await db
        .select()
        .from(coachingNews)
        .where(
          and(
            eq(coachingNews.headline, headline),
            gte(coachingNews.publishedAt, oneDayAgo)
          )
        )
        .limit(1);

      return existing.length > 0;
    } catch (error) {
      console.error("[NewsIngestion] Dedup check error:", error);
      return false;
    }
  }

  // Save processed news to database
  async saveNews(item: ProcessedNewsItem): Promise<void> {
    try {
      const isDup = await this.isDuplicate(item.headline, item.sourceUrl);
      if (isDup) {
        console.log(`[NewsIngestion] Skipping duplicate: ${item.headline.substring(0, 50)}...`);
        return;
      }

      await db.insert(coachingNews).values({
        headline: item.headline,
        summary: item.summary,
        source: item.source,
        sourceUrl: item.sourceUrl,
        division: item.division,
        newsType: item.newsType,
        imageUrl: item.imageUrl,
        confidenceScore: item.confidence,
        sourceTweetId: null,
        isPublished: true,
        publishedAt: new Date(),
      });

      console.log(`[NewsIngestion] Saved: ${item.headline.substring(0, 50)}...`);
    } catch (error: any) {
      if (error?.code === '23505') {
        return;
      }
      console.error("[NewsIngestion] Save error:", error);
    }
  }

  // Main ingestion function - fetch from all sources
  async ingestAll(): Promise<{ tweetsProcessed: number; articlesProcessed: number; newsSaved: number }> {
    console.log("[NewsIngestion] Starting full ingestion...");
    let tweetsProcessed = 0;
    let articlesProcessed = 0;
    let newsSaved = 0;

    // 1. Fetch from Twitter accounts
    for (const account of TWITTER_ACCOUNTS) {
      try {
        const tweets = await this.fetchTwitterTimeline(account.username);
        for (const tweet of tweets) {
          tweetsProcessed++;
          const processed = await this.processWithAI(tweet.text, `@${account.username}`, account.division);
          if (processed) {
            processed.tweetId = tweet.id;
            await this.saveNews(processed);
            newsSaved++;
          }
        }
      } catch (error) {
        console.error(`[NewsIngestion] Error processing ${account.username}:`, error);
      }
    }

    // 2. Search Twitter for portal keywords
    try {
      const portalTweets = await this.searchTwitter("college football transfer portal");
      for (const tweet of portalTweets.slice(0, 10)) {
        tweetsProcessed++;
        const processed = await this.processWithAI(tweet.text, "Twitter Search", "FBS");
        if (processed) {
          processed.tweetId = tweet.id;
          await this.saveNews(processed);
          newsSaved++;
        }
      }
    } catch (error) {
      console.error("[NewsIngestion] Portal search error:", error);
    }

    // 3. Fetch from Google for each division
    for (const [division, queries] of Object.entries(SEARCH_QUERIES)) {
      for (const query of queries) {
        try {
          const results = await this.searchGoogle(query, division);
          for (const result of results) {
            articlesProcessed++;
            const content = `${result.title}. ${result.snippet}`;
            const processed = await this.processWithAI(content, result.link, division);
            if (processed) {
              processed.sourceUrl = result.link;
              processed.imageUrl = result.pagemap?.cse_image?.[0]?.src;
              await this.saveNews(processed);
              newsSaved++;
            }
          }
        } catch (error) {
          console.error(`[NewsIngestion] Google search error for ${division}:`, error);
        }
      }
    }

    console.log(`[NewsIngestion] Complete: ${tweetsProcessed} tweets, ${articlesProcessed} articles, ${newsSaved} saved`);
    return { tweetsProcessed, articlesProcessed, newsSaved };
  }

  // Fetch FCS-specific news
  async ingestFCS(): Promise<{ articlesProcessed: number; newsSaved: number }> {
    console.log("[NewsIngestion] Fetching FCS news...");
    let articlesProcessed = 0;
    let newsSaved = 0;

    const fcsQueries = [
      "FCS football transfer portal 2025",
      "FCS coaching changes",
      "Division I-AA football news",
      "FCS football recruiting",
    ];

    for (const query of fcsQueries) {
      try {
        const results = await this.searchGoogle(query, "FCS");
        for (const result of results) {
          articlesProcessed++;
          const content = `${result.title}. ${result.snippet}`;
          const processed = await this.processWithAI(content, result.link, "FCS");
          if (processed) {
            processed.sourceUrl = result.link;
            processed.imageUrl = result.pagemap?.cse_image?.[0]?.src;
            await this.saveNews(processed);
            newsSaved++;
          }
        }
      } catch (error) {
        console.error(`[NewsIngestion] FCS search error:`, error);
      }
    }

    // Also search Twitter for FCS content
    try {
      const fcsTweets = await this.searchTwitter("FCS football transfer");
      for (const tweet of fcsTweets.slice(0, 10)) {
        const processed = await this.processWithAI(tweet.text, "Twitter FCS", "FCS");
        if (processed) {
          processed.tweetId = tweet.id;
          await this.saveNews(processed);
          newsSaved++;
        }
      }
    } catch (error) {
      console.error("[NewsIngestion] FCS Twitter error:", error);
    }

    console.log(`[NewsIngestion] FCS Complete: ${articlesProcessed} articles, ${newsSaved} saved`);
    return { articlesProcessed, newsSaved };
  }

  // Get cached or fresh news
  async getLatestNews(division?: string, limit: number = 50): Promise<any[]> {
    const cacheKey = `news_${division || "all"}_${limit}`;
    const cached = newsCache.get(cacheKey);
    if (cached) return cached as any[];

    try {
      let results;
      
      if (division && division !== "all") {
        results = await db
          .select()
          .from(coachingNews)
          .where(eq(coachingNews.division, division))
          .orderBy(desc(coachingNews.publishedAt))
          .limit(limit);
      } else {
        results = await db
          .select()
          .from(coachingNews)
          .orderBy(desc(coachingNews.publishedAt))
          .limit(limit);
      }

      newsCache.set(cacheKey, results);
      return results;
    } catch (error) {
      console.error("[NewsIngestion] Get news error:", error);
      return [];
    }
  }

  // Clear cache to force refresh
  clearCache(): void {
    newsCache.flushAll();
  }
}

export const newsIngestionService = new NewsIngestionService();

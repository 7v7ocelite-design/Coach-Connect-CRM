import { db } from "../db";
import { twitterMonitoredAccounts, twitterRawTweets } from "@shared/schema";
import { eq } from "drizzle-orm";

const TWITTER_BEARER_TOKEN = process.env.TWITTER_BEARER_TOKEN;
const TWITTER_API_BASE = 'https://api.twitter.com/2';

interface TwitterUser {
  id: string;
  username: string;
  name: string;
}

interface Tweet {
  id: string;
  text: string;
  created_at: string;
  author_id: string;
}

interface TwitterResponse {
  data?: Tweet[];
  includes?: { users?: TwitterUser[] };
  meta?: { newest_id?: string; result_count?: number };
}

export async function getTwitterUserId(username: string): Promise<string | null> {
  if (!TWITTER_BEARER_TOKEN) {
    console.error('[Twitter] TWITTER_BEARER_TOKEN not set');
    return null;
  }

  try {
    const response = await fetch(
      `${TWITTER_API_BASE}/users/by/username/${username}`,
      {
        headers: {
          'Authorization': `Bearer ${TWITTER_BEARER_TOKEN}`,
        },
      }
    );
    
    if (!response.ok) {
      console.error(`[Twitter] Failed to get user ID for ${username}: ${response.status}`);
      return null;
    }
    
    const data = await response.json();
    return data.data?.id || null;
  } catch (error) {
    console.error(`[Twitter] Error fetching user ID for ${username}:`, error);
    return null;
  }
}

export async function fetchRecentTweets(
  userId: string, 
  sinceId?: string
): Promise<Tweet[]> {
  if (!TWITTER_BEARER_TOKEN) {
    console.error('[Twitter] TWITTER_BEARER_TOKEN not set');
    return [];
  }

  try {
    const params = new URLSearchParams({
      'tweet.fields': 'created_at,author_id',
      'max_results': '10',
    });
    
    if (sinceId) {
      params.append('since_id', sinceId);
    }

    const response = await fetch(
      `${TWITTER_API_BASE}/users/${userId}/tweets?${params}`,
      {
        headers: {
          'Authorization': `Bearer ${TWITTER_BEARER_TOKEN}`,
        },
      }
    );
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Twitter] Failed to fetch tweets: ${response.status} - ${errorText}`);
      return [];
    }
    
    const data: TwitterResponse = await response.json();
    return data.data || [];
  } catch (error) {
    console.error('[Twitter] Error fetching tweets:', error);
    return [];
  }
}

export async function fetchAndStoreTweetsForAccount(username: string): Promise<number> {
  console.log(`[Twitter] Fetching tweets for @${username}`);
  
  const [account] = await db
    .select()
    .from(twitterMonitoredAccounts)
    .where(eq(twitterMonitoredAccounts.username, username))
    .limit(1);

  if (!account) {
    console.error(`[Twitter] Account @${username} not found in database`);
    return 0;
  }

  const userId = await getTwitterUserId(username);
  if (!userId) {
    console.error(`[Twitter] Could not get Twitter user ID for @${username}`);
    return 0;
  }

  const tweets = await fetchRecentTweets(userId, account.lastTweetId || undefined);
  
  if (tweets.length === 0) {
    console.log(`[Twitter] No new tweets for @${username}`);
    return 0;
  }

  let storedCount = 0;
  let newestId = account.lastTweetId;

  for (const tweet of tweets) {
    try {
      const existing = await db
        .select()
        .from(twitterRawTweets)
        .where(eq(twitterRawTweets.id, tweet.id))
        .limit(1);

      if (existing.length === 0) {
        await db.insert(twitterRawTweets).values({
          id: tweet.id,
          authorUsername: username,
          content: tweet.text,
          tweetUrl: `https://twitter.com/${username}/status/${tweet.id}`,
          postedAt: tweet.created_at ? new Date(tweet.created_at) : null,
          isProcessed: false,
        });
        storedCount++;
      }

      if (!newestId || tweet.id > newestId) {
        newestId = tweet.id;
      }
    } catch (error) {
      console.error(`[Twitter] Error storing tweet ${tweet.id}:`, error);
    }
  }

  if (newestId && newestId !== account.lastTweetId) {
    await db
      .update(twitterMonitoredAccounts)
      .set({ lastTweetId: newestId })
      .where(eq(twitterMonitoredAccounts.id, account.id));
  }

  console.log(`[Twitter] Stored ${storedCount} new tweets for @${username}`);
  
  // Update account stats
  if (storedCount > 0) {
    const currentCount = (account as any).tweetCount || 0;
    await db
      .update(twitterMonitoredAccounts)
      .set({ 
        tweetCount: currentCount + storedCount,
        lastFetchedAt: new Date()
      })
      .where(eq(twitterMonitoredAccounts.id, account.id));
  }
  
  return storedCount;
}

export async function fetchAllMonitoredAccounts(): Promise<{ username: string; count: number }[]> {
  const accounts = await db
    .select()
    .from(twitterMonitoredAccounts)
    .where(eq(twitterMonitoredAccounts.isActive, true));

  const results: { username: string; count: number }[] = [];

  for (const account of accounts) {
    const count = await fetchAndStoreTweetsForAccount(account.username);
    results.push({ username: account.username, count });
    
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  return results;
}

export async function addMonitoredAccount(
  username: string, 
  displayName?: string, 
  accountType: string = 'portal_news'
): Promise<boolean> {
  try {
    const cleanUsername = username.replace('@', '');
    
    await db.insert(twitterMonitoredAccounts).values({
      username: cleanUsername,
      displayName: displayName || cleanUsername,
      accountType,
      isActive: true,
    });
    
    console.log(`[Twitter] Added monitored account: @${cleanUsername}`);
    return true;
  } catch (error: any) {
    if (error.code === '23505') {
      console.log(`[Twitter] Account @${username} already exists`);
      return false;
    }
    console.error(`[Twitter] Error adding account @${username}:`, error);
    throw error;
  }
}

export async function getMonitoredAccounts() {
  return db.select().from(twitterMonitoredAccounts);
}

export async function getUnprocessedTweets(limit: number = 50) {
  return db
    .select()
    .from(twitterRawTweets)
    .where(eq(twitterRawTweets.isProcessed, false))
    .limit(limit);
}

export async function markTweetProcessed(
  tweetId: string, 
  isRelevant: boolean, 
  notes?: string
) {
  return db
    .update(twitterRawTweets)
    .set({
      isProcessed: true,
      isRelevant,
      processingNotes: notes,
    })
    .where(eq(twitterRawTweets.id, tweetId));
}

export function isTwitterConfigured(): boolean {
  return !!TWITTER_BEARER_TOKEN;
}

// ===== KEYWORD SEARCH =====
// Search queries for portal and coaching news

export const PORTAL_KEYWORDS = [
  '"entered the portal"',
  '"transfer portal"',
  '"has entered"',
  '"entering the portal"',
  '"in the portal"',
];

export const COACHING_KEYWORDS = [
  '"has been hired as"',
  '"leaving for"',
  '"named head coach"',
  '"hired as"',
  '"new head coach"',
  '"coaching change"',
  '"new OC"',
  '"new DC"',
  '"joins staff"',
];

interface TweetWithAuthor extends Tweet {
  authorUsername: string;
  authorVerified: boolean;
}

export async function searchTwitterByKeyword(
  query: string,
  maxResults: number = 20
): Promise<TweetWithAuthor[]> {
  if (!TWITTER_BEARER_TOKEN) {
    console.error('[Twitter] TWITTER_BEARER_TOKEN not set');
    return [];
  }

  try {
    const params = new URLSearchParams({
      'query': `${query} -is:retweet lang:en`,
      'tweet.fields': 'created_at,author_id',
      'expansions': 'author_id',
      'user.fields': 'username,name,verified',
      'max_results': String(Math.min(maxResults, 100)),
    });

    const response = await fetch(
      `${TWITTER_API_BASE}/tweets/search/recent?${params}`,
      {
        headers: {
          'Authorization': `Bearer ${TWITTER_BEARER_TOKEN}`,
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Twitter] Keyword search failed: ${response.status} - ${errorText}`);
      return [];
    }

    const data: TwitterResponse & { includes?: { users?: Array<{ id: string; username: string; verified?: boolean }> } } = await response.json();
    
    // Build author map from includes
    const authorMap = new Map<string, { username: string; verified: boolean }>();
    if (data.includes?.users) {
      for (const user of data.includes.users) {
        authorMap.set(user.id, { 
          username: user.username, 
          verified: user.verified || false 
        });
      }
    }
    
    // Attach author info to each tweet
    const tweetsWithAuthors: TweetWithAuthor[] = (data.data || []).map(tweet => {
      const author = authorMap.get(tweet.author_id) || { username: 'unknown', verified: false };
      return {
        ...tweet,
        authorUsername: author.username,
        authorVerified: author.verified,
      };
    });
    
    return tweetsWithAuthors;
  } catch (error) {
    console.error('[Twitter] Keyword search error:', error);
    return [];
  }
}

export async function fetchPortalKeywordTweets(): Promise<number> {
  console.log('[Twitter] Fetching portal keyword tweets...');
  let totalStored = 0;

  for (const keyword of PORTAL_KEYWORDS) {
    try {
      const tweets = await searchTwitterByKeyword(keyword, 10);
      console.log(`[Twitter] Found ${tweets.length} tweets for "${keyword}"`);

      for (const tweet of tweets) {
        try {
          const existing = await db
            .select()
            .from(twitterRawTweets)
            .where(eq(twitterRawTweets.id, tweet.id))
            .limit(1);

          if (existing.length === 0) {
            await db.insert(twitterRawTweets).values({
              id: tweet.id,
              authorUsername: tweet.authorUsername,
              content: tweet.text,
              tweetUrl: `https://twitter.com/${tweet.authorUsername}/status/${tweet.id}`,
              postedAt: tweet.created_at ? new Date(tweet.created_at) : null,
              isProcessed: false,
            });
            totalStored++;
            console.log(`[Twitter] Stored tweet from @${tweet.authorUsername} (verified: ${tweet.authorVerified})`);
          }
        } catch (err) {
          console.error(`[Twitter] Error storing keyword tweet:`, err);
        }
      }

      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      console.error(`[Twitter] Error searching "${keyword}":`, error);
    }
  }

  console.log(`[Twitter] Stored ${totalStored} portal keyword tweets`);
  return totalStored;
}

export async function fetchCoachingKeywordTweets(): Promise<number> {
  console.log('[Twitter] Fetching coaching keyword tweets...');
  let totalStored = 0;

  for (const keyword of COACHING_KEYWORDS) {
    try {
      const tweets = await searchTwitterByKeyword(`${keyword} football`, 10);
      console.log(`[Twitter] Found ${tweets.length} tweets for "${keyword}"`);

      for (const tweet of tweets) {
        try {
          const existing = await db
            .select()
            .from(twitterRawTweets)
            .where(eq(twitterRawTweets.id, tweet.id))
            .limit(1);

          if (existing.length === 0) {
            await db.insert(twitterRawTweets).values({
              id: tweet.id,
              authorUsername: tweet.authorUsername,
              content: tweet.text,
              tweetUrl: `https://twitter.com/${tweet.authorUsername}/status/${tweet.id}`,
              postedAt: tweet.created_at ? new Date(tweet.created_at) : null,
              isProcessed: false,
            });
            totalStored++;
            console.log(`[Twitter] Stored tweet from @${tweet.authorUsername} (verified: ${tweet.authorVerified})`);
          }
        } catch (err) {
          console.error(`[Twitter] Error storing keyword tweet:`, err);
        }
      }

      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      console.error(`[Twitter] Error searching "${keyword}":`, error);
    }
  }

  console.log(`[Twitter] Stored ${totalStored} coaching keyword tweets`);
  return totalStored;
}

export async function deleteMonitoredAccount(id: string): Promise<boolean> {
  try {
    await db.delete(twitterMonitoredAccounts).where(eq(twitterMonitoredAccounts.id, id));
    return true;
  } catch (error) {
    console.error('[Twitter] Error deleting account:', error);
    return false;
  }
}

export async function toggleAccountActive(id: string, isActive: boolean): Promise<boolean> {
  try {
    await db
      .update(twitterMonitoredAccounts)
      .set({ isActive })
      .where(eq(twitterMonitoredAccounts.id, id));
    return true;
  } catch (error) {
    console.error('[Twitter] Error toggling account:', error);
    return false;
  }
}

export async function updateAccountStats(username: string, newTweets: number) {
  const [account] = await db
    .select()
    .from(twitterMonitoredAccounts)
    .where(eq(twitterMonitoredAccounts.username, username))
    .limit(1);
  
  if (account) {
    const currentCount = (account as any).tweetCount || 0;
    await db
      .update(twitterMonitoredAccounts)
      .set({ 
        tweetCount: currentCount + newTweets,
        lastFetchedAt: new Date()
      })
      .where(eq(twitterMonitoredAccounts.id, account.id));
  }
}

// Cross-reference Twitter bio for movement detection confirmation
export async function checkTwitterBioForSchool(username: string, targetSchool: string): Promise<{
  confirmed: boolean;
  confidenceScore: number;
  bioText: string | null;
  evidenceUrl: string | null;
}> {
  if (!TWITTER_BEARER_TOKEN) {
    console.error('[Twitter] TWITTER_BEARER_TOKEN not set');
    return { confirmed: false, confidenceScore: 0, bioText: null, evidenceUrl: null };
  }

  try {
    const cleanUsername = username.replace('@', '').trim();
    
    const response = await fetch(
      `${TWITTER_API_BASE}/users/by/username/${cleanUsername}?user.fields=description,location`,
      {
        headers: {
          'Authorization': `Bearer ${TWITTER_BEARER_TOKEN}`,
        },
      }
    );
    
    if (!response.ok) {
      console.error(`[Twitter] Failed to get user profile for ${cleanUsername}: ${response.status}`);
      return { confirmed: false, confidenceScore: 0, bioText: null, evidenceUrl: null };
    }
    
    const data = await response.json();
    const user = data.data;
    
    if (!user) {
      return { confirmed: false, confidenceScore: 0, bioText: null, evidenceUrl: null };
    }

    const bioText = user.description || '';
    const location = user.location || '';
    const combinedText = `${bioText} ${location}`.toLowerCase();
    const targetSchoolLower = targetSchool.toLowerCase();
    
    // Check for school name in bio/location
    let confidenceScore = 0;
    let confirmed = false;
    
    // Direct match of school name
    if (combinedText.includes(targetSchoolLower)) {
      confidenceScore = 0.95;
      confirmed = true;
    } else {
      // Check for partial matches (e.g., "Texas Tech" matches "Texas Tech Red Raiders")
      const schoolWords = targetSchoolLower.split(' ').filter(w => w.length > 2);
      const matchingWords = schoolWords.filter(word => combinedText.includes(word));
      
      if (matchingWords.length >= 2) {
        confidenceScore = 0.75;
        confirmed = true;
      } else if (matchingWords.length === 1 && schoolWords.length === 1) {
        confidenceScore = 0.60;
        confirmed = true;
      }
    }

    return {
      confirmed,
      confidenceScore,
      bioText: user.description || null,
      evidenceUrl: `https://twitter.com/${cleanUsername}`,
    };
  } catch (error) {
    console.error(`[Twitter] Error checking bio for ${username}:`, error);
    return { confirmed: false, confidenceScore: 0, bioText: null, evidenceUrl: null };
  }
}

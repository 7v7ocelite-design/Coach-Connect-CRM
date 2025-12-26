import { fetchAllMonitoredAccounts } from './twitter-service';
import { processUnprocessedTweets } from './ai-intel-parser';
import { aiAgent } from './ai-agent';
import { sportsDataService } from '../sportsdata-service';
import { newsIngestionService } from './news-ingestion';
import { db } from '../db';
import { coachingNews } from '@shared/schema';

let isRunning = false;
let lastRunAt: Date | null = null;
let lastDeepRefreshAt: Date | null = null;
let intervalId: NodeJS.Timeout | null = null;
let deepRefreshIntervalId: NodeJS.Timeout | null = null;

interface SchedulerStatus {
  isRunning: boolean;
  lastRunAt: Date | null;
  lastDeepRefreshAt: Date | null;
  nextRunAt: Date | null;
  intervalMinutes: number;
}

const INTERVAL_MINUTES = 15;
const DEEP_REFRESH_HOURS = 12;

// Fetch and store news from SportsData.io
async function fetchSportsDataNews(): Promise<{ fetched: number; added: number }> {
  console.log('[SportsData] Fetching news from SportsData.io...');
  
  try {
    const news = await sportsDataService.getNews();
    
    if (!Array.isArray(news)) {
      console.log('[SportsData] No news items returned');
      return { fetched: 0, added: 0 };
    }
    
    console.log(`[SportsData] Received ${news.length} news items`);
    let added = 0;
    
    for (const item of news.slice(0, 20)) {
      try {
        // Check if this news already exists by source URL or similar content
        const headline = item.Title || item.Headline || 'CFB News Update';
        const summary = item.Content || item.Summary || '';
        
        // Skip if no meaningful content
        if (!headline || headline.length < 10) continue;
        
        // Determine news type from content
        let newsType = 'general';
        const lowerContent = (headline + ' ' + summary).toLowerCase();
        if (lowerContent.includes('transfer') || lowerContent.includes('portal')) {
          newsType = 'transfer';
        } else if (lowerContent.includes('coach') || lowerContent.includes('hire') || lowerContent.includes('fired')) {
          newsType = 'coaching';
        } else if (lowerContent.includes('commit') || lowerContent.includes('recruit')) {
          newsType = 'recruiting';
        }
        
        await db.insert(coachingNews).values({
          headline: headline.slice(0, 500),
          summary: summary.slice(0, 2000) || null,
          content: summary.slice(0, 5000) || null,
          newsType,
          source: 'SportsData.io',
          sourceUrl: item.Url || null,
          relatedSchool: item.Team || null,
          isVerified: true,
          isPublished: true,
          publishedAt: item.Updated ? new Date(item.Updated) : new Date(),
        });
        added++;
      } catch (err) {
        // Skip duplicates or errors silently
      }
    }
    
    console.log(`[SportsData] Added ${added} new coaching news items`);
    return { fetched: news.length, added };
  } catch (error) {
    console.error('[SportsData] Error fetching news:', error);
    return { fetched: 0, added: 0 };
  }
}

// Deep refresh runs every 12 hours - pulls from all data sources
export async function runDeepRefresh(): Promise<{
  sportsDataNews: { fetched: number; added: number };
  newsIngestion: { tweetsProcessed: number; articlesProcessed: number; newsSaved: number };
  fcsNews: { articlesProcessed: number; newsSaved: number };
  completedAt: Date;
}> {
  console.log('[Scheduler] Starting 12-hour Deep Refresh...');
  
  // Fetch from SportsData.io
  const sportsDataNews = await fetchSportsDataNews();
  
  // Run full news ingestion (Twitter + Google Search)
  let newsIngestion = { tweetsProcessed: 0, articlesProcessed: 0, newsSaved: 0 };
  let fcsNews = { articlesProcessed: 0, newsSaved: 0 };
  
  try {
    newsIngestion = await newsIngestionService.ingestAll();
    console.log(`[Scheduler] News Ingestion: ${newsIngestion.tweetsProcessed} tweets, ${newsIngestion.articlesProcessed} articles, ${newsIngestion.newsSaved} saved`);
  } catch (err) {
    console.error('[Scheduler] News ingestion error:', err);
  }
  
  // Run FCS-specific ingestion
  try {
    fcsNews = await newsIngestionService.ingestFCS();
    console.log(`[Scheduler] FCS News: ${fcsNews.articlesProcessed} articles, ${fcsNews.newsSaved} saved`);
  } catch (err) {
    console.error('[Scheduler] FCS ingestion error:', err);
  }
  
  lastDeepRefreshAt = new Date();
  
  console.log('[Scheduler] Deep Refresh complete!');
  console.log(`[Scheduler] SportsData.io: ${sportsDataNews.fetched} fetched, ${sportsDataNews.added} added`);
  
  return {
    sportsDataNews,
    newsIngestion,
    fcsNews,
    completedAt: lastDeepRefreshAt,
  };
}

export async function runIntelCycle(): Promise<{
  twitterResults: any;
  aiResults: any;
  agentResults: any;
  completedAt: Date;
}> {
  console.log('[Scheduler] Starting Intel Cycle...');
  
  // Step 1: Fetch tweets from monitored accounts
  console.log('[Scheduler] Step 1: Fetching tweets from monitored accounts...');
  const twitterResults = await fetchAllMonitoredAccounts();
  const totalTweets = twitterResults.reduce((sum: number, r: any) => sum + r.count, 0);
  
  // Step 2: Process tweets with AI to extract intel
  console.log('[Scheduler] Step 2: Processing tweets with AI...');
  const aiResults = await processUnprocessedTweets(20);
  
  // Step 3: Run AI Agent to auto-approve high-confidence intel and execute actions
  console.log('[Scheduler] Step 3: Running AI Agent for auto-approval...');
  const agentResults = await aiAgent.processAllPendingIntel();
  
  lastRunAt = new Date();
  
  console.log('[Scheduler] Intel Cycle complete!');
  console.log(`[Scheduler] Tweets fetched: ${totalTweets}`);
  console.log(`[Scheduler] Relevant intel found: ${aiResults.relevant}`);
  console.log(`[Scheduler] AI Agent: ${agentResults.processed} processed, ${agentResults.autoApproved} auto-approved`);
  
  return {
    twitterResults: { accounts: twitterResults.length, newTweets: totalTweets },
    aiResults,
    agentResults,
    completedAt: lastRunAt,
  };
}

export function startScheduler() {
  if (isRunning) {
    console.log('[Scheduler] Already running');
    return;
  }
  
  console.log(`[Scheduler] Starting (every ${INTERVAL_MINUTES} minutes, deep refresh every ${DEEP_REFRESH_HOURS} hours)`);
  isRunning = true;
  
  // Run initial cycles
  runIntelCycle().catch(err => console.error('[Scheduler] Intel cycle error:', err));
  runDeepRefresh().catch(err => console.error('[Scheduler] Deep refresh error:', err));
  
  // Regular intel cycle every 15 minutes
  intervalId = setInterval(() => {
    runIntelCycle().catch(err => console.error('[Scheduler] Intel cycle error:', err));
  }, INTERVAL_MINUTES * 60 * 1000);
  
  // Deep refresh every 12 hours
  deepRefreshIntervalId = setInterval(() => {
    runDeepRefresh().catch(err => console.error('[Scheduler] Deep refresh error:', err));
  }, DEEP_REFRESH_HOURS * 60 * 60 * 1000);
}

export function stopScheduler() {
  if (!isRunning) {
    console.log('[Scheduler] Not running');
    return;
  }
  
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  if (deepRefreshIntervalId) {
    clearInterval(deepRefreshIntervalId);
    deepRefreshIntervalId = null;
  }
  isRunning = false;
  console.log('[Scheduler] Stopped');
}

export function getSchedulerStatus(): SchedulerStatus {
  const nextRunAt = lastRunAt && isRunning
    ? new Date(lastRunAt.getTime() + INTERVAL_MINUTES * 60 * 1000)
    : null;
    
  return {
    isRunning,
    lastRunAt,
    lastDeepRefreshAt,
    nextRunAt,
    intervalMinutes: INTERVAL_MINUTES,
  };
}

export default {
  runIntelCycle,
  runDeepRefresh,
  startScheduler,
  stopScheduler,
  getSchedulerStatus,
};

import { fetchAllMonitoredAccounts } from './twitter-service';
import { processUnprocessedTweets } from './ai-intel-parser';

let isRunning = false;
let lastRunAt: Date | null = null;
let intervalId: NodeJS.Timeout | null = null;

interface SchedulerStatus {
  isRunning: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  intervalMinutes: number;
}

const INTERVAL_MINUTES = 15;

export async function runIntelCycle(): Promise<{
  twitterResults: any;
  aiResults: any;
  completedAt: Date;
}> {
  console.log('[Scheduler] Starting Intel Cycle...');
  
  console.log('[Scheduler] Fetching tweets from monitored accounts...');
  const twitterResults = await fetchAllMonitoredAccounts();
  const totalTweets = twitterResults.reduce((sum: number, r: any) => sum + r.count, 0);
  
  console.log('[Scheduler] Processing tweets with AI...');
  const aiResults = await processUnprocessedTweets(20);
  
  lastRunAt = new Date();
  
  console.log('[Scheduler] Intel Cycle complete!');
  console.log(`[Scheduler] Tweets fetched: ${totalTweets}`);
  console.log(`[Scheduler] Relevant intel found: ${aiResults.relevant}`);
  
  return {
    twitterResults: { accounts: twitterResults.length, newTweets: totalTweets },
    aiResults,
    completedAt: lastRunAt,
  };
}

export function startScheduler() {
  if (isRunning) {
    console.log('[Scheduler] Already running');
    return;
  }
  
  console.log(`[Scheduler] Starting (every ${INTERVAL_MINUTES} minutes)`);
  isRunning = true;
  
  runIntelCycle().catch(err => console.error('[Scheduler] Intel cycle error:', err));
  
  intervalId = setInterval(() => {
    runIntelCycle().catch(err => console.error('[Scheduler] Intel cycle error:', err));
  }, INTERVAL_MINUTES * 60 * 1000);
}

export function stopScheduler() {
  if (!isRunning || !intervalId) {
    console.log('[Scheduler] Not running');
    return;
  }
  
  clearInterval(intervalId);
  intervalId = null;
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
    nextRunAt,
    intervalMinutes: INTERVAL_MINUTES,
  };
}

export default {
  runIntelCycle,
  startScheduler,
  stopScheduler,
  getSchedulerStatus,
};

import { fetchAllMonitoredAccounts } from './twitter-service';
import { processUnprocessedTweets } from './ai-intel-parser';
import { aiAgent } from './ai-agent';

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

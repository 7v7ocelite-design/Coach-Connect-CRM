import { googleSearchService } from '../services/google-search';
import { db } from '../db';
import { coachingNews } from '@shared/schema';
import { eq } from 'drizzle-orm';

const FBS_SCHOOLS = [
  'Alabama', 'Georgia', 'Ohio State', 'Michigan', 'Texas',
  'USC', 'Oregon', 'Florida State', 'Clemson', 'Penn State',
  'LSU', 'Tennessee', 'Notre Dame', 'Oklahoma', 'Miami',
  'Florida', 'Auburn', 'Texas A&M', 'Wisconsin', 'Iowa',
  'North Carolina', 'Utah', 'Kansas State', 'Ole Miss', 'UCLA'
];

async function runCoachingNewsJob() {
  console.log('[Coaching News Job] Starting...');
  
  if (!googleSearchService.isConfigured()) {
    console.log('[Coaching News Job] Skipping - Google Search API not configured');
    return { insertedCount: 0, skippedCount: 0 };
  }
  
  try {
    const results = await googleSearchService.processAllSchools(FBS_SCHOOLS);
    
    let insertedCount = 0;
    let skippedCount = 0;
    
    for (const [school, newsItems] of results) {
      for (const news of newsItems) {
        try {
          const existing = await db.select()
            .from(coachingNews)
            .where(eq(coachingNews.headline, news.headline))
            .limit(1);
          
          if (existing.length > 0) {
            skippedCount++;
            continue;
          }
          
          await db.insert(coachingNews).values({
            headline: news.headline,
            summary: news.summary,
            content: news.summary,
            newsType: news.news_type,
            division: news.division || 'FBS',
            source: news.source,
            sourceUrl: news.source_url,
            relatedSchool: news.related_school,
            position: news.position,
            confidenceScore: news.confidence_score,
            publishedAt: news.published_at ? new Date(news.published_at) : new Date(),
            isVerified: false,
            isPublished: false
          });
          
          insertedCount++;
          console.log(`[Coaching News] Inserted: ${news.headline.substring(0, 50)}...`);
        } catch (error: any) {
          if (error.code === '23505') {
            skippedCount++;
          } else {
            console.error(`[Coaching News] Insert error for ${school}:`, error.message);
            skippedCount++;
          }
        }
      }
    }
    
    console.log(`[Coaching News Job] Completed. Inserted: ${insertedCount}, Skipped: ${skippedCount}`);
    return { insertedCount, skippedCount };
  } catch (error) {
    console.error('[Coaching News Job] Error:', error);
    throw error;
  }
}

const SIX_HOURS = 6 * 60 * 60 * 1000;

export function startCoachingNewsJob() {
  console.log('[Coaching News Job] Scheduled to run every 6 hours');
  
  setTimeout(() => {
    runCoachingNewsJob().catch(console.error);
  }, 10000);
  
  setInterval(() => {
    runCoachingNewsJob().catch(console.error);
  }, SIX_HOURS);
}

export { runCoachingNewsJob };

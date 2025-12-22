// ADD THESE ROUTES TO server/routes.ts

// ============= TWITTER FEED ROUTES =============

// Get tweets for public feed (filtered by accounts or division)
app.get('/api/twitter/feed', async (req, res) => {
  try {
    const { accounts, limit = '20' } = req.query;
    const limitNum = Math.min(parseInt(limit as string) || 20, 50);
    
    let query = db.select()
      .from(twitterRawTweets)
      .orderBy(desc(twitterRawTweets.postedAt))
      .limit(limitNum);
    
    // Filter by specific accounts if provided
    if (accounts) {
      const accountList = (accounts as string).split(',');
      query = db.select()
        .from(twitterRawTweets)
        .where(inArray(twitterRawTweets.authorUsername, accountList))
        .orderBy(desc(twitterRawTweets.postedAt))
        .limit(limitNum);
    }
    
    const tweets = await query;
    
    res.json({ 
      success: true, 
      tweets,
      count: tweets.length 
    });
  } catch (error: any) {
    console.error('Error fetching Twitter feed:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get coaching intel/news for the carousel (approved extractions)
app.get('/api/coaching-carousel', async (req, res) => {
  try {
    const { limit = '20', division } = req.query;
    const limitNum = Math.min(parseInt(limit as string) || 20, 50);
    
    // Get approved intel extractions
    let query = db.select()
      .from(intelExtractions)
      .where(eq(intelExtractions.status, 'approved'))
      .orderBy(desc(intelExtractions.createdAt))
      .limit(limitNum);
    
    const intel = await query;
    
    // Also get recent coaching news
    const news = await db.select()
      .from(coachingNews)
      .where(eq(coachingNews.isPublished, true))
      .orderBy(desc(coachingNews.publishedAt))
      .limit(limitNum);
    
    // Combine and format for carousel
    const carouselItems = [
      ...intel.map(item => ({
        id: item.id,
        type: 'intel',
        headline: `${item.coachName}: ${item.fromSchool || 'Unknown'} → ${item.toSchool || 'Unknown'}`,
        subtext: item.position || item.extractionType,
        source: 'Twitter Intel',
        timestamp: item.createdAt,
        confidence: item.confidenceScore,
      })),
      ...news.map(item => ({
        id: item.id,
        type: 'news',
        headline: item.headline,
        subtext: item.summary,
        source: 'Verified News',
        timestamp: item.publishedAt,
        newsType: item.newsType,
      }))
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
     .slice(0, limitNum);
    
    res.json({ 
      success: true, 
      items: carouselItems,
      count: carouselItems.length 
    });
  } catch (error: any) {
    console.error('Error fetching coaching carousel:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get live stats for the news page header
app.get('/api/portal-stats', async (req, res) => {
  try {
    // Count tweets from last 24 hours
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const [tweetCount] = await db.select({ count: sql`count(*)` })
      .from(twitterRawTweets)
      .where(gte(twitterRawTweets.postedAt, oneDayAgo));
    
    const [intelCount] = await db.select({ count: sql`count(*)` })
      .from(intelExtractions)
      .where(
        and(
          eq(intelExtractions.status, 'approved'),
          gte(intelExtractions.createdAt, oneDayAgo)
        )
      );
    
    const [newsCount] = await db.select({ count: sql`count(*)` })
      .from(coachingNews)
      .where(eq(coachingNews.isPublished, true));
    
    const [accountCount] = await db.select({ count: sql`count(*)` })
      .from(twitterMonitoredAccounts)
      .where(eq(twitterMonitoredAccounts.isActive, true));
    
    res.json({
      success: true,
      stats: {
        tweetsLast24h: Number(tweetCount?.count || 0),
        intelLast24h: Number(intelCount?.count || 0),
        totalNews: Number(newsCount?.count || 0),
        monitoredAccounts: Number(accountCount?.count || 0),
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Trigger manual Twitter fetch (for refresh button on public page)
app.post('/api/twitter/refresh', async (req, res) => {
  try {
    // Rate limit: check last fetch time
    const lastFetch = global.lastTwitterFetch || 0;
    const now = Date.now();
    const minInterval = 60000; // 1 minute minimum between fetches
    
    if (now - lastFetch < minInterval) {
      return res.json({ 
        success: true, 
        message: 'Rate limited - please wait before refreshing',
        cached: true 
      });
    }
    
    global.lastTwitterFetch = now;
    
    // Import and run the Twitter fetch
    const { twitterService } = await import('./services/twitter-service');
    const result = await twitterService.fetchAllMonitoredTweets();
    
    res.json({ 
      success: true, 
      message: `Fetched ${result.newTweets} new tweets from ${result.accountsChecked} accounts`,
      ...result
    });
  } catch (error: any) {
    console.error('Error refreshing Twitter:', error);
    res.status(500).json({ error: error.message });
  }
});

// Don't forget to add these imports at the top of routes.ts:
// import { inArray, gte, sql } from 'drizzle-orm';
// import { twitterRawTweets, twitterMonitoredAccounts, intelExtractions, coachingNews } from '@shared/schema';

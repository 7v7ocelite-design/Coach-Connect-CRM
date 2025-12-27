Create API Endpoint Files in Replit
LOCATION
Project: Coach Connect CRM (Replit)
Folder: /api/automation/ (already exists, currently empty)
FILE 1: Create /api/automation/ingest-tweets.js
javascriptconst { createClient } = require('@supabase/supabase-js');
const Anthropic = require('@anthropic-ai/sdk').default;

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const startTime = Date.now();

  // Verify webhook secret
  const webhookSecret = req.headers['x-apify-token'];
  if (webhookSecret !== process.env.APIFY_WEBHOOK_SECRET) {
    console.log('Unauthorized attempt - invalid token');
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    let tweets = [];

    // Handle different Apify payload formats
    if (req.body.resource && req.body.resource.defaultDatasetId) {
      // Webhook notification - fetch data from dataset
      const datasetId = req.body.resource.defaultDatasetId;
      console.log(`Fetching from dataset: ${datasetId}`);
      const response = await fetch(
        `https://api.apify.com/v2/datasets/${datasetId}/items?token=${process.env.APIFY_API_TOKEN}&limit=100`
      );
      tweets = await response.json();
    } else if (Array.isArray(req.body)) {
      tweets = req.body;
    } else if (req.body.items) {
      tweets = req.body.items;
    } else {
      tweets = [req.body];
    }

    console.log(`Processing ${tweets.length} tweets...`);

    const results = { processed: 0, created: 0, skipped: 0, errors: [] };

    for (const tweet of tweets) {
      try {
        const tweetText = tweet.text || tweet.full_text;
        if (!tweetText) { 
          results.skipped++; 
          continue; 
        }

        // Use Claude to extract structured data
        const extracted = await extractPortalData(tweetText);

        if (!extracted.isPortalEntry) { 
          results.skipped++; 
          continue; 
        }

        // Build source URL
        let sourceUrl = tweet.url;
        if (!sourceUrl && tweet.author && tweet.author.userName && tweet.id) {
          sourceUrl = `https://twitter.com/${tweet.author.userName}/status/${tweet.id}`;
        } else if (!sourceUrl && tweet.authorUsername && tweet.id) {
          sourceUrl = `https://twitter.com/${tweet.authorUsername}/status/${tweet.id}`;
        }

        // Save to Supabase
        const { error } = await supabase
          .from('portal_entries')
          .upsert({
            player_name: extracted.playerName,
            position: normalizePosition(extracted.position),
            from_school: extracted.fromSchool,
            to_school: extracted.toSchool || null,
            eligibility_years: extracted.eligibility || null,
            source: 'twitter',
            source_url: sourceUrl,
            raw_text: tweetText.substring(0, 1000),
            confidence: extracted.confidence || 'medium',
            scraped_at: tweet.createdAt || new Date().toISOString()
          }, { 
            onConflict: 'player_name,from_school',
            ignoreDuplicates: false 
          });

        if (error) {
          console.error('Supabase error:', error);
          results.errors.push({ player: extracted.playerName, error: error.message });
        } else {
          results.processed++;
          results.created++;
          console.log(`✅ ${extracted.playerName} (${extracted.position}) - ${extracted.fromSchool}`);
        }

      } catch (err) {
        console.error('Tweet processing error:', err);
        results.errors.push({ tweet: tweet.id, error: err.message });
      }
    }

    // Log the automation run
    await supabase.from('automation_logs').insert({
      source: 'apify_twitter',
      action: 'ingest_tweets',
      records_processed: results.processed,
      records_created: results.created,
      errors: results.errors.length,
      error_details: results.errors.length > 0 ? results.errors : null,
      run_time_ms: Date.now() - startTime
    });

    console.log(`Complete: ${results.processed} processed, ${results.skipped} skipped, ${results.errors.length} errors`);

    return res.status(200).json({ success: true, ...results, runTimeMs: Date.now() - startTime });

  } catch (error) {
    console.error('Handler error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

// Claude extracts structured portal data from tweet text
async function extractPortalData(tweetText) {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 500,
      messages: [{
        role: 'user',
        content: `You extract transfer portal data from tweets. Return ONLY valid JSON, no other text.

Tweet: "${tweetText}"

Return this exact structure:
{
  "isPortalEntry": true,
  "playerName": "First Last",
  "position": "QB",
  "fromSchool": "School Name",
  "toSchool": null,
  "eligibility": 3,
  "confidence": "high"
}

Rules:
- isPortalEntry = true ONLY if a specific player entering/in the portal is mentioned
- If tweet is news summary, list, or commentary without specific player, isPortalEntry = false
- position should be: QB,
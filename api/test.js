const { createClient } = require("@supabase/supabase-js");
const Anthropic = require("@anthropic-ai/sdk").default;

module.exports = async function handler(req, res) {
  const status = { supabase: false, claude: false, apify: false, errors: [] };

  // Test Supabase
  try {
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY,
    );
    const { error } = await supabase
      .from("portal_entries")
      .select("count")
      .limit(1);
    if (error) throw error;
    status.supabase = true;
  } catch (e) {
    status.errors.push(`Supabase: ${e.message}`);
  }

  // Test Claude
  try {
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 10,
      messages: [{ role: "user", content: "Say OK" }],
    });
    if (response.content[0].text) status.claude = true;
  } catch (e) {
    status.errors.push(`Claude: ${e.message}`);
  }

  // Test Apify
  try {
    const response = await fetch(
      `https://api.apify.com/v2/datasets/${process.env.APIFY_TWITTER_DATASET_ID}?token=${process.env.APIFY_API_TOKEN}`,
    );
    status.apify = response.ok;
    if (!response.ok) throw new Error(`Status ${response.status}`);
  } catch (e) {
    status.errors.push(`Apify: ${e.message}`);
  }

  const success = status.supabase && status.claude && status.apify;
  return res.status(success ? 200 : 500).json({
    success,
    connections: status,
    timestamp: new Date().toISOString(),
  });
};

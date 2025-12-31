import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { intelExtractions, twitterRawTweets } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { getCredibilityScore, adjustConfidenceWithCredibility } from './credibility-scoring';
import { inferOpportunities } from './opportunity-inference';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface ExtractedIntel {
  extractionType: 'coach_move' | 'player_transfer' | 'hire' | 'departure' | 'promotion' | 'not_relevant';
  coachName?: string;
  playerName?: string;
  fromSchool?: string;
  toSchool?: string;
  position?: string;
  confidenceScore: number;
  summary: string;
  // Enhanced fields
  affectedPositions?: string[];
  opportunityLevel?: 'HIGH' | 'MEDIUM' | 'LOW';
  sourceCredibility?: number;
}

const SYSTEM_PROMPT = `You are a college football intelligence analyst. Your job is to extract structured information about coaching changes and player transfers from tweets.

Analyze the tweet and extract:
1. Type of news: coach_move, player_transfer, hire, departure, promotion, or not_relevant
2. Person's name (coach or player)
3. From school (the school LOSING the person - CRITICAL for player transfers)
4. To school (if mentioned)  
5. Position (if mentioned)
6. Confidence score (0.0 to 1.0)

Respond ONLY with valid JSON in this exact format:
{
  "extractionType": "coach_move|player_transfer|hire|departure|promotion|not_relevant",
  "coachName": "string or null",
  "playerName": "string or null", 
  "fromSchool": "string or null",
  "toSchool": "string or null",
  "position": "string or null",
  "confidenceScore": 0.0-1.0,
  "summary": "brief one-line summary of what happened"
}

Guidelines:
- If the tweet is not about coaching changes or player transfers, use "not_relevant"
- For coaching moves between schools, use "coach_move"
- For new hires (no previous school mentioned), use "hire"
- For departures (leaving, no destination), use "departure"
- For promotions within same school, use "promotion"
- For PLAYER TRANSFERS (entering the transfer portal), use "player_transfer"
  - IMPORTANT: fromSchool is the school the player is LEAVING (entering portal from)
  - Track which school is losing players for portal analytics
- Confidence should be high (0.8+) only if names and schools are explicitly stated
- Extract full school names when possible (e.g., "Texas A&M" not just "A&M")
- For position, use standard abbreviations: HC, OC, DC, QB, RB, WR, etc.`;

export async function parseTwitterIntel(tweetContent: string, authorUsername: string): Promise<ExtractedIntel> {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `Tweet from @${authorUsername}:\n\n"${tweetContent}"\n\nExtract the intel as JSON:`,
        },
      ],
    });

    const textContent = response.content.find(c => c.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      throw new Error('No text response from Claude');
    }

    const jsonMatch = textContent.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }

    const parsed = JSON.parse(jsonMatch[0]) as ExtractedIntel;
    return parsed;

  } catch (error) {
    console.error('[AI Parser] Error parsing tweet:', error);
    return {
      extractionType: 'not_relevant',
      confidenceScore: 0,
      summary: 'Failed to parse tweet',
    };
  }
}

export async function processUnprocessedTweets(limit: number = 10) {
  console.log('[AI Parser] Starting AI processing of tweets...');
  
  const tweets = await db
    .select()
    .from(twitterRawTweets)
    .where(eq(twitterRawTweets.isProcessed, false))
    .limit(limit);

  console.log(`[AI Parser] Found ${tweets.length} unprocessed tweets`);

  const results = {
    processed: 0,
    relevant: 0,
    notRelevant: 0,
    errors: 0,
  };

  for (const tweet of tweets) {
    try {
      const intel = await parseTwitterIntel(tweet.content, tweet.authorUsername);
      
      const isRelevant = intel.extractionType !== 'not_relevant';
      
      if (isRelevant) {
        // Apply credibility scoring
        const credibility = getCredibilityScore(tweet.authorUsername);
        const adjustedConfidence = adjustConfidenceWithCredibility(intel.confidenceScore, credibility);
        
        // Infer opportunities from coaching changes
        let affectedPositions: string[] = [];
        let opportunityLevel: string | null = null;
        
        if (intel.extractionType === 'hire' || intel.extractionType === 'coach_move') {
          const opportunity = inferOpportunities(intel.position);
          if (opportunity) {
            affectedPositions = opportunity.positions;
            opportunityLevel = opportunity.opportunityLevel;
          }
        }
        
        try {
          await db.insert(intelExtractions).values({
            sourceTweetId: tweet.id,
            extractionType: intel.extractionType,
            coachName: intel.coachName || null,
            playerName: intel.playerName || null,
            fromSchool: intel.fromSchool || null,
            toSchool: intel.toSchool || null,
            position: intel.position || null,
            confidenceScore: adjustedConfidence,
            rawAiResponse: JSON.stringify({
              ...intel,
              sourceCredibility: credibility.score,
              credibilityTier: credibility.tier,
              affectedPositions,
              opportunityLevel,
            }),
            status: 'pending',
          });
        } catch (insertError: any) {
          if (insertError?.code !== '23505') {
            throw insertError;
          }
        }
        results.relevant++;
        
        console.log(`[AI Parser] Extracted: ${intel.extractionType} - ${intel.coachName || intel.playerName} (Confidence: ${Math.round(adjustedConfidence * 100)}%, Credibility: ${credibility.label})`);
      } else {
        results.notRelevant++;
      }

      await db
        .update(twitterRawTweets)
        .set({
          isProcessed: true,
          isRelevant: isRelevant,
          processingNotes: intel.summary,
        })
        .where(eq(twitterRawTweets.id, tweet.id));

      results.processed++;
      
      await new Promise(resolve => setTimeout(resolve, 500));

    } catch (error) {
      console.error(`[AI Parser] Error processing tweet ${tweet.id}:`, error);
      results.errors++;
    }
  }

  console.log(`[AI Parser] Complete: ${results.relevant} relevant, ${results.notRelevant} not relevant, ${results.errors} errors`);
  return results;
}

export async function getPendingIntelExtractions(limit: number = 20) {
  return await db
    .select()
    .from(intelExtractions)
    .where(eq(intelExtractions.status, 'pending'))
    .orderBy(intelExtractions.createdAt)
    .limit(limit);
}

export async function approveIntelExtraction(extractionId: string, reviewedBy: string) {
  await db
    .update(intelExtractions)
    .set({
      status: 'approved',
      reviewedBy,
      reviewedAt: new Date(),
    })
    .where(eq(intelExtractions.id, extractionId));
}

export async function rejectIntelExtraction(extractionId: string, reviewedBy: string) {
  await db
    .update(intelExtractions)
    .set({
      status: 'rejected',
      reviewedBy,
      reviewedAt: new Date(),
    })
    .where(eq(intelExtractions.id, extractionId));
}

export default {
  parseTwitterIntel,
  processUnprocessedTweets,
  getPendingIntelExtractions,
  approveIntelExtraction,
  rejectIntelExtraction,
};

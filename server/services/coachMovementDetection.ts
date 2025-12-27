import Anthropic from "@anthropic-ai/sdk";
import { storage } from "../storage";

const anthropic = new Anthropic();

const TWITTER_BEARER_TOKEN = process.env.TWITTER_BEARER_TOKEN;

interface MovementDetectionResult {
  coachId: string;
  coachName: string;
  source: string;
  detectedSchool?: string;
  detectedPosition?: string;
  sourceText?: string;
  sourceUrl?: string;
  confidenceScore: number;
}

interface ScanResults {
  twitterScanned: number;
  googleNewsScanned: number;
  movementsDetected: number;
  errors: string[];
}

const MOVEMENT_KEYWORDS = [
  "new role", "excited to join", "excited to announce", "joining",
  "new chapter", "thrilled to be", "officially", "blessed to be",
  "new home", "can't wait to get to work", "let's go", "new opportunity",
  "hired as", "named", "promoted to", "accepted position"
];

async function getTwitterUserByUsername(username: string): Promise<any> {
  if (!TWITTER_BEARER_TOKEN) {
    console.log("Twitter API not configured - skipping Twitter scan");
    return null;
  }

  const cleanUsername = username.replace("@", "").trim();
  if (!cleanUsername) return null;

  try {
    const response = await fetch(
      `https://api.twitter.com/2/users/by/username/${cleanUsername}?user.fields=description,location`,
      {
        headers: {
          Authorization: `Bearer ${TWITTER_BEARER_TOKEN}`,
        },
      }
    );

    if (!response.ok) {
      console.error(`Twitter API error for ${cleanUsername}:`, response.status);
      return null;
    }

    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error(`Error fetching Twitter user ${cleanUsername}:`, error);
    return null;
  }
}

async function searchRecentTweets(username: string): Promise<any[]> {
  if (!TWITTER_BEARER_TOKEN) return [];

  const cleanUsername = username.replace("@", "").trim();
  if (!cleanUsername) return [];

  try {
    const response = await fetch(
      `https://api.twitter.com/2/tweets/search/recent?query=from:${cleanUsername}&max_results=10&tweet.fields=created_at,text`,
      {
        headers: {
          Authorization: `Bearer ${TWITTER_BEARER_TOKEN}`,
        },
      }
    );

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return data.data || [];
  } catch (error) {
    console.error(`Error searching tweets for ${cleanUsername}:`, error);
    return [];
  }
}

async function analyzeTextForMovement(
  coachName: string,
  currentSchool: string,
  text: string,
  source: string
): Promise<{ isMovement: boolean; newSchool?: string; newPosition?: string; confidence: number }> {
  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 500,
      messages: [
        {
          role: "user",
          content: `Analyze if this text indicates that a football coach has moved to a new school.

Coach Name: ${coachName}
Current School in Database: ${currentSchool || "Unknown"}
Text to Analyze: "${text}"
Source: ${source}

Respond in JSON format only:
{
  "isMovement": true/false,
  "newSchool": "Name of new school if detected, null otherwise",
  "newPosition": "New position/title if detected, null otherwise",
  "confidence": 0.0-1.0,
  "reasoning": "Brief explanation"
}

Only mark isMovement as true if there's clear evidence of a job change to a DIFFERENT school than "${currentSchool || 'their current school'}".
Be conservative - don't flag false positives.`,
        },
      ],
    });

    const content = response.content[0];
    if (content.type === "text") {
      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          isMovement: parsed.isMovement || false,
          newSchool: parsed.newSchool || undefined,
          newPosition: parsed.newPosition || undefined,
          confidence: parsed.confidence || 0.5,
        };
      }
    }
  } catch (error) {
    console.error("Error analyzing text for movement:", error);
  }

  return { isMovement: false, confidence: 0 };
}

async function searchGoogleNews(coachName: string): Promise<{ url: string; title: string; snippet: string }[]> {
  try {
    const queries = [
      `${coachName} football hired`,
      `${coachName} coaching change`,
    ];

    const results: { url: string; title: string; snippet: string }[] = [];

    for (const query of queries) {
      const response = await fetch(
        `https://www.google.com/search?q=${encodeURIComponent(query)}&tbm=nws`,
        {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          },
        }
      );

      if (response.ok) {
        const html = await response.text();
        const titleMatches = html.match(/<h3[^>]*>(.*?)<\/h3>/g) || [];
        const snippetMatches = html.match(/<div class="[^"]*BNeawe[^"]*"[^>]*>(.*?)<\/div>/g) || [];

        for (let i = 0; i < Math.min(titleMatches.length, 3); i++) {
          results.push({
            url: `https://news.google.com/search?q=${encodeURIComponent(query)}`,
            title: titleMatches[i]?.replace(/<[^>]*>/g, "") || "",
            snippet: snippetMatches[i]?.replace(/<[^>]*>/g, "") || "",
          });
        }
      }
    }

    return results;
  } catch (error) {
    console.error(`Error searching Google News for ${coachName}:`, error);
    return [];
  }
}

export async function scanCoachMovements(): Promise<ScanResults> {
  const results: ScanResults = {
    twitterScanned: 0,
    googleNewsScanned: 0,
    movementsDetected: 0,
    errors: [],
  };

  try {
    const coachesWithTwitter = await storage.getCoachesWithTwitter();
    console.log(`Found ${coachesWithTwitter.length} coaches with Twitter handles`);

    const sampleSize = Math.min(coachesWithTwitter.length, 10);
    const samplesToCheck = coachesWithTwitter.slice(0, sampleSize);

    for (const coach of samplesToCheck) {
      const coachName = `${coach.firstName} ${coach.lastName}`;
      const twitterHandle = coach.twitter || coach.socialMedia;

      try {
        if (twitterHandle) {
          const twitterUser = await getTwitterUserByUsername(twitterHandle);
          results.twitterScanned++;

          if (twitterUser?.description) {
            const bioAnalysis = await analyzeTextForMovement(
              coachName,
              coach.schoolName || "",
              twitterUser.description,
              "twitter_bio"
            );

            if (bioAnalysis.isMovement && bioAnalysis.confidence >= 0.6) {
              await storage.createPendingCoachUpdate({
                coachId: coach.id,
                detectedSchool: bioAnalysis.newSchool,
                detectedPosition: bioAnalysis.newPosition,
                previousSchool: coach.schoolName,
                previousPosition: coach.positionTitle,
                source: "twitter_bio",
                sourceText: twitterUser.description,
                confidenceScore: bioAnalysis.confidence,
              });
              results.movementsDetected++;
            }
          }

          const recentTweets = await searchRecentTweets(twitterHandle);
          for (const tweet of recentTweets) {
            const hasMovementKeyword = MOVEMENT_KEYWORDS.some((kw) =>
              tweet.text.toLowerCase().includes(kw.toLowerCase())
            );

            if (hasMovementKeyword) {
              const tweetAnalysis = await analyzeTextForMovement(
                coachName,
                coach.schoolName || "",
                tweet.text,
                "twitter_tweet"
              );

              if (tweetAnalysis.isMovement && tweetAnalysis.confidence >= 0.7) {
                await storage.createPendingCoachUpdate({
                  coachId: coach.id,
                  detectedSchool: tweetAnalysis.newSchool,
                  detectedPosition: tweetAnalysis.newPosition,
                  previousSchool: coach.schoolName,
                  previousPosition: coach.positionTitle,
                  source: "twitter_tweet",
                  sourceText: tweet.text,
                  sourceUrl: `https://twitter.com/${twitterHandle}/status/${tweet.id}`,
                  confidenceScore: tweetAnalysis.confidence,
                });
                results.movementsDetected++;
              }
            }
          }

          await new Promise((resolve) => setTimeout(resolve, 1000));
        }

        const newsResults = await searchGoogleNews(coachName);
        results.googleNewsScanned++;

        for (const news of newsResults) {
          const combinedText = `${news.title} ${news.snippet}`;
          const newsAnalysis = await analyzeTextForMovement(
            coachName,
            coach.schoolName || "",
            combinedText,
            "google_news"
          );

          if (newsAnalysis.isMovement && newsAnalysis.confidence >= 0.7) {
            await storage.createPendingCoachUpdate({
              coachId: coach.id,
              detectedSchool: newsAnalysis.newSchool,
              detectedPosition: newsAnalysis.newPosition,
              previousSchool: coach.schoolName,
              previousPosition: coach.positionTitle,
              source: "google_news",
              sourceText: combinedText,
              sourceUrl: news.url,
              confidenceScore: newsAnalysis.confidence,
            });
            results.movementsDetected++;
          }
        }
      } catch (error) {
        const errorMsg = `Error scanning coach ${coachName}: ${error}`;
        console.error(errorMsg);
        results.errors.push(errorMsg);
      }
    }
  } catch (error) {
    const errorMsg = `Error in coach movement scan: ${error}`;
    console.error(errorMsg);
    results.errors.push(errorMsg);
  }

  console.log("Scan complete:", results);
  return results;
}

export async function verifyCoachAtSchool(coachId: string): Promise<boolean> {
  try {
    const coach = await storage.getCoach(coachId);
    if (!coach) return false;

    const twitterHandle = coach.twitter || coach.socialMedia;
    if (!twitterHandle) {
      return false;
    }

    const twitterUser = await getTwitterUserByUsername(twitterHandle);
    if (!twitterUser?.description) {
      return false;
    }

    const schoolName = coach.schoolName?.toLowerCase() || "";
    const bioLower = twitterUser.description.toLowerCase();

    if (schoolName && bioLower.includes(schoolName)) {
      await storage.updateCoachVerificationStatus(coachId, "verified");
      return true;
    }

    return false;
  } catch (error) {
    console.error(`Error verifying coach ${coachId}:`, error);
    return false;
  }
}

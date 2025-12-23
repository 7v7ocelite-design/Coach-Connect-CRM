# AI RESEARCH AGENT - Auto-Find Missing Coach Twitter Handles

## OVERVIEW

Build a background AI agent that automatically finds and verifies Twitter handles for coaches in your database who are missing this information.

**How it works:**
1. Scans database for coaches missing Twitter handles
2. Uses Twitter API to search "Coach Name + School Name"
3. Uses AI (Claude) to verify the account is legitimate
4. Updates database with verified handles
5. Runs automatically on a schedule (or manually triggered)

---

## FEATURE 1: Research Agent Service

Create `server/services/research-agent.ts`:

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { coaches } from '@shared/schema';
import { eq, isNull, or, and } from 'drizzle-orm';

const anthropic = new Anthropic();

interface TwitterSearchResult {
  username: string;
  name: string;
  bio: string;
  verified: boolean;
  followersCount: number;
  profileUrl: string;
}

interface ResearchResult {
  coachId: string;
  coachName: string;
  schoolName: string;
  foundTwitter: string | null;
  confidence: number;
  reasoning: string;
  status: 'found' | 'not_found' | 'uncertain' | 'error';
}

export class ResearchAgent {
  private twitterBearerToken: string;
  
  constructor() {
    this.twitterBearerToken = process.env.TWITTER_BEARER_TOKEN || '';
  }

  /**
   * Get coaches missing Twitter handles
   */
  async getCoachesMissingTwitter(limit: number = 50): Promise<any[]> {
    const coachesWithoutTwitter = await db.select()
      .from(coaches)
      .where(
        or(
          isNull(coaches.twitter),
          eq(coaches.twitter, ''),
          eq(coaches.twitter, '-')
        )
      )
      .limit(limit);
    
    return coachesWithoutTwitter;
  }

  /**
   * Search Twitter for a coach
   */
  async searchTwitterForCoach(coachName: string, schoolName: string): Promise<TwitterSearchResult[]> {
    const query = `${coachName} ${schoolName} football coach`;
    
    try {
      const response = await fetch(
        `https://api.twitter.com/2/users/search?query=${encodeURIComponent(query)}&user.fields=description,verified,public_metrics`,
        {
          headers: {
            'Authorization': `Bearer ${this.twitterBearerToken}`,
          },
        }
      );
      
      if (!response.ok) {
        console.error('Twitter search failed:', response.status);
        return [];
      }
      
      const data = await response.json();
      
      if (!data.data) return [];
      
      return data.data.map((user: any) => ({
        username: user.username,
        name: user.name,
        bio: user.description || '',
        verified: user.verified || false,
        followersCount: user.public_metrics?.followers_count || 0,
        profileUrl: `https://twitter.com/${user.username}`,
      }));
    } catch (error) {
      console.error('Twitter search error:', error);
      return [];
    }
  }

  /**
   * Use AI to verify if a Twitter account belongs to the coach
   */
  async verifyTwitterAccount(
    coachName: string,
    schoolName: string,
    position: string,
    candidates: TwitterSearchResult[]
  ): Promise<{ username: string | null; confidence: number; reasoning: string }> {
    
    if (candidates.length === 0) {
      return { username: null, confidence: 0, reasoning: 'No candidates found in Twitter search' };
    }

    const prompt = `
You are verifying Twitter accounts for college football coaches.

**Coach to find:**
- Name: ${coachName}
- School: ${schoolName}
- Position: ${position || 'Unknown'}

**Twitter account candidates:**
${candidates.map((c, i) => `
${i + 1}. @${c.username}
   - Display Name: ${c.name}
   - Bio: ${c.bio || 'No bio'}
   - Followers: ${c.followersCount}
   - Verified: ${c.verified ? 'Yes' : 'No'}
`).join('\n')}

**Your task:**
Determine which account (if any) belongs to this coach. Consider:
1. Does the name match or closely match?
2. Does the bio mention the school or coaching?
3. Does the bio mention football or the position?
4. Is the follower count reasonable for a college coach?

**Respond in JSON format:**
{
  "selectedAccount": "@username" or null if none match,
  "confidence": 0.0 to 1.0,
  "reasoning": "Brief explanation"
}

Only select an account if you're reasonably confident (>0.7) it's the right person.
`;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        return { username: null, confidence: 0, reasoning: 'AI response error' };
      }

      // Parse JSON from response
      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return { username: null, confidence: 0, reasoning: 'Could not parse AI response' };
      }

      const result = JSON.parse(jsonMatch[0]);
      return {
        username: result.selectedAccount?.replace('@', '') || null,
        confidence: result.confidence || 0,
        reasoning: result.reasoning || '',
      };
    } catch (error) {
      console.error('AI verification error:', error);
      return { username: null, confidence: 0, reasoning: 'AI verification failed' };
    }
  }

  /**
   * Research a single coach
   */
  async researchCoach(coach: any): Promise<ResearchResult> {
    const coachName = `${coach.firstName} ${coach.lastName}`.trim();
    
    console.log(`[RESEARCH] Searching for: ${coachName} at ${coach.schoolName}`);

    // Search Twitter
    const candidates = await this.searchTwitterForCoach(coachName, coach.schoolName);
    
    if (candidates.length === 0) {
      return {
        coachId: coach.id,
        coachName,
        schoolName: coach.schoolName,
        foundTwitter: null,
        confidence: 0,
        reasoning: 'No Twitter accounts found matching search',
        status: 'not_found',
      };
    }

    // Verify with AI
    const verification = await this.verifyTwitterAccount(
      coachName,
      coach.schoolName,
      coach.positionTitle,
      candidates
    );

    if (verification.username && verification.confidence >= 0.7) {
      return {
        coachId: coach.id,
        coachName,
        schoolName: coach.schoolName,
        foundTwitter: verification.username,
        confidence: verification.confidence,
        reasoning: verification.reasoning,
        status: 'found',
      };
    } else if (verification.username && verification.confidence >= 0.5) {
      return {
        coachId: coach.id,
        coachName,
        schoolName: coach.schoolName,
        foundTwitter: verification.username,
        confidence: verification.confidence,
        reasoning: verification.reasoning,
        status: 'uncertain',
      };
    }

    return {
      coachId: coach.id,
      coachName,
      schoolName: coach.schoolName,
      foundTwitter: null,
      confidence: verification.confidence,
      reasoning: verification.reasoning,
      status: 'not_found',
    };
  }

  /**
   * Update coach with found Twitter handle
   */
  async updateCoachTwitter(coachId: string, twitter: string): Promise<void> {
    await db.update(coaches)
      .set({ 
        twitter,
        updatedAt: new Date(),
      })
      .where(eq(coaches.id, coachId));
  }

  /**
   * Run research on batch of coaches
   */
  async runResearchBatch(limit: number = 20, autoUpdate: boolean = false): Promise<{
    processed: number;
    found: number;
    uncertain: number;
    notFound: number;
    results: ResearchResult[];
  }> {
    const coachesToResearch = await this.getCoachesMissingTwitter(limit);
    
    console.log(`[RESEARCH] Starting research on ${coachesToResearch.length} coaches`);
    
    const results: ResearchResult[] = [];
    let found = 0;
    let uncertain = 0;
    let notFound = 0;

    for (const coach of coachesToResearch) {
      try {
        const result = await this.researchCoach(coach);
        results.push(result);

        if (result.status === 'found') {
          found++;
          if (autoUpdate && result.foundTwitter) {
            await this.updateCoachTwitter(coach.id, result.foundTwitter);
            console.log(`[RESEARCH] Updated ${result.coachName} with @${result.foundTwitter}`);
          }
        } else if (result.status === 'uncertain') {
          uncertain++;
        } else {
          notFound++;
        }

        // Rate limiting - wait between requests
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        console.error(`[RESEARCH] Error researching ${coach.firstName} ${coach.lastName}:`, error);
        results.push({
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          schoolName: coach.schoolName,
          foundTwitter: null,
          confidence: 0,
          reasoning: 'Research error',
          status: 'error',
        });
      }
    }

    return {
      processed: coachesToResearch.length,
      found,
      uncertain,
      notFound,
      results,
    };
  }
}

export const researchAgent = new ResearchAgent();
```

---

## FEATURE 2: Research Agent API Routes

Add to `server/routes.ts`:

```typescript
import { researchAgent } from './services/research-agent';

// Get coaches missing Twitter handles
app.get('/api/admin/research/missing-twitter', requireAdmin, async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const coaches = await researchAgent.getCoachesMissingTwitter(Number(limit));
    
    res.json({
      success: true,
      count: coaches.length,
      coaches: coaches.map(c => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
        school: c.schoolName,
        position: c.positionTitle,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Run research agent (manual trigger)
app.post('/api/admin/research/run', requireAdmin, async (req, res) => {
  try {
    const { limit = 10, autoUpdate = false } = req.body;
    
    const results = await researchAgent.runResearchBatch(
      Math.min(Number(limit), 50), // Max 50 per run
      Boolean(autoUpdate)
    );
    
    res.json({
      success: true,
      message: `Processed ${results.processed} coaches`,
      ...results,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Research single coach
app.post('/api/admin/research/coach/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    const [coach] = await db.select()
      .from(coaches)
      .where(eq(coaches.id, id))
      .limit(1);
    
    if (!coach) {
      return res.status(404).json({ error: 'Coach not found' });
    }
    
    const result = await researchAgent.researchCoach(coach);
    
    res.json({
      success: true,
      result,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Approve and update coach Twitter from research
app.post('/api/admin/research/approve/:coachId', requireAdmin, async (req, res) => {
  try {
    const { coachId } = req.params;
    const { twitter } = req.body;
    
    await researchAgent.updateCoachTwitter(coachId, twitter);
    
    res.json({
      success: true,
      message: `Updated coach with @${twitter}`,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});
```

---

## FEATURE 3: Research Agent Dashboard UI

Create `client/src/components/admin/ResearchAgentDashboard.tsx`:

```tsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { 
  Search, Play, Check, X, AlertCircle, User, 
  Twitter, Loader2, RefreshCw, ExternalLink 
} from 'lucide-react';

interface ResearchResult {
  coachId: string;
  coachName: string;
  schoolName: string;
  foundTwitter: string | null;
  confidence: number;
  reasoning: string;
  status: 'found' | 'not_found' | 'uncertain' | 'error';
}

export default function ResearchAgentDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [batchSize, setBatchSize] = useState(10);
  const [autoUpdate, setAutoUpdate] = useState(false);
  const [results, setResults] = useState<ResearchResult[]>([]);

  // Get coaches missing Twitter
  const { data: missingData, isLoading: loadingMissing } = useQuery({
    queryKey: ['missing-twitter'],
    queryFn: async () => {
      const res = await fetch('/api/admin/research/missing-twitter?limit=100', {
        credentials: 'include',
      });
      return res.json();
    },
  });

  // Run research mutation
  const runResearchMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/research/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ limit: batchSize, autoUpdate }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setResults(data.results || []);
        toast({
          title: 'Research Complete',
          description: `Found: ${data.found}, Uncertain: ${data.uncertain}, Not Found: ${data.notFound}`,
        });
        queryClient.invalidateQueries({ queryKey: ['missing-twitter'] });
        queryClient.invalidateQueries({ queryKey: ['coaches'] });
      } else {
        toast({ title: 'Error', description: data.error, variant: 'destructive' });
      }
    },
  });

  // Approve Twitter handle mutation
  const approveMutation = useMutation({
    mutationFn: async ({ coachId, twitter }: { coachId: string; twitter: string }) => {
      const res = await fetch(`/api/admin/research/approve/${coachId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ twitter }),
      });
      return res.json();
    },
    onSuccess: (data, variables) => {
      toast({ title: 'Twitter Updated', description: `Added @${variables.twitter}` });
      // Remove from results
      setResults(prev => prev.filter(r => r.coachId !== variables.coachId));
      queryClient.invalidateQueries({ queryKey: ['coaches'] });
      queryClient.invalidateQueries({ queryKey: ['missing-twitter'] });
    },
  });

  const missingCount = missingData?.count || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Search className="h-6 w-6" />
            AI Research Agent
          </h2>
          <p className="text-muted-foreground">
            Automatically find missing Twitter handles for coaches
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Missing Twitter</p>
                <p className="text-2xl font-bold text-orange-600">
                  {loadingMissing ? '...' : missingCount}
                </p>
              </div>
              <User className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Found This Session</p>
                <p className="text-2xl font-bold text-green-600">
                  {results.filter(r => r.status === 'found').length}
                </p>
              </div>
              <Check className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Need Review</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {results.filter(r => r.status === 'uncertain').length}
                </p>
              </div>
              <AlertCircle className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Run Research Agent</CardTitle>
          <CardDescription>
            Search Twitter for coaches missing handles and verify with AI
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label>Batch Size</Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="w-24"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="auto-update"
                checked={autoUpdate}
                onCheckedChange={setAutoUpdate}
              />
              <Label htmlFor="auto-update">
                Auto-update high confidence matches (≥70%)
              </Label>
            </div>

            <Button
              onClick={() => runResearchMutation.mutate()}
              disabled={runResearchMutation.isPending}
              size="lg"
            >
              {runResearchMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Run Research ({batchSize} coaches)
            </Button>
          </div>

          {runResearchMutation.isPending && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <p className="text-blue-700 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Researching coaches... This may take a few minutes.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Research Results ({results.length})</span>
              <Button variant="outline" size="sm" onClick={() => setResults([])}>
                Clear Results
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {results.map((result) => (
                <div
                  key={result.coachId}
                  className={`p-3 rounded-lg border ${
                    result.status === 'found'
                      ? 'bg-green-50 border-green-200'
                      : result.status === 'uncertain'
                      ? 'bg-yellow-50 border-yellow-200'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{result.coachName}</span>
                        <Badge variant="outline">{result.schoolName}</Badge>
                        <Badge
                          variant={
                            result.status === 'found'
                              ? 'default'
                              : result.status === 'uncertain'
                              ? 'secondary'
                              : 'outline'
                          }
                          className={
                            result.status === 'found'
                              ? 'bg-green-600'
                              : result.status === 'uncertain'
                              ? 'bg-yellow-600'
                              : ''
                          }
                        >
                          {result.status === 'found' && `${Math.round(result.confidence * 100)}% confident`}
                          {result.status === 'uncertain' && `${Math.round(result.confidence * 100)}% uncertain`}
                          {result.status === 'not_found' && 'Not Found'}
                          {result.status === 'error' && 'Error'}
                        </Badge>
                      </div>

                      {result.foundTwitter && (
                        <div className="flex items-center gap-2 mt-1">
                          <Twitter className="h-4 w-4 text-blue-500" />
                          <a
                            href={`https://twitter.com/${result.foundTwitter}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-1"
                          >
                            @{result.foundTwitter}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}

                      <p className="text-sm text-muted-foreground mt-1">
                        {result.reasoning}
                      </p>
                    </div>

                    {result.foundTwitter && result.status !== 'found' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-green-600"
                          onClick={() =>
                            approveMutation.mutate({
                              coachId: result.coachId,
                              twitter: result.foundTwitter!,
                            })
                          }
                        >
                          <Check className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600"
                          onClick={() =>
                            setResults(prev =>
                              prev.filter(r => r.coachId !== result.coachId)
                            )
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sample of coaches missing Twitter */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Coaches Missing Twitter</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => queryClient.invalidateQueries({ queryKey: ['missing-twitter'] })}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingMissing ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
              {missingData?.coaches?.slice(0, 30).map((coach: any) => (
                <div
                  key={coach.id}
                  className="p-2 text-sm border rounded flex justify-between items-center"
                >
                  <div>
                    <p className="font-medium">{coach.name}</p>
                    <p className="text-xs text-muted-foreground">{coach.school}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {missingCount > 30 && (
            <p className="text-sm text-muted-foreground mt-2">
              Showing 30 of {missingCount} coaches
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## FEATURE 4: Add to Admin Tabs

Add Research Agent as a tab in the Admin page or AI Agent section:

```tsx
// In Admin.tsx or wherever you have tabs
import ResearchAgentDashboard from '@/components/admin/ResearchAgentDashboard';

// Add tab
<TabsTrigger value="research">
  <Search className="h-4 w-4 mr-2" />
  Research
</TabsTrigger>

// Add content
<TabsContent value="research">
  <ResearchAgentDashboard />
</TabsContent>
```

---

## FEATURE 5: Background Scheduler (Optional)

Add to `server/services/research-scheduler.ts` for automatic overnight runs:

```typescript
import { researchAgent } from './research-agent';

class ResearchScheduler {
  private isRunning = false;
  private intervalId: NodeJS.Timeout | null = null;

  async runScheduledResearch() {
    if (this.isRunning) {
      console.log('[RESEARCH SCHEDULER] Already running, skipping...');
      return;
    }

    this.isRunning = true;
    console.log('[RESEARCH SCHEDULER] Starting scheduled research...');

    try {
      // Run research on 20 coaches with auto-update enabled
      const results = await researchAgent.runResearchBatch(20, true);
      console.log(`[RESEARCH SCHEDULER] Complete: Found ${results.found}, Updated automatically`);
    } catch (error) {
      console.error('[RESEARCH SCHEDULER] Error:', error);
    } finally {
      this.isRunning = false;
    }
  }

  // Run every 6 hours
  start() {
    console.log('[RESEARCH SCHEDULER] Starting scheduler (every 6 hours)');
    this.intervalId = setInterval(() => {
      this.runScheduledResearch();
    }, 6 * 60 * 60 * 1000); // 6 hours
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const researchScheduler = new ResearchScheduler();
```

Start it in your server initialization:
```typescript
// In server/index.ts or app initialization
import { researchScheduler } from './services/research-scheduler';

// Start the scheduler
researchScheduler.start();
```

---

## USAGE

1. **Manual Run:** Go to Admin → Research → Click "Run Research (10 coaches)"
2. **Review Results:** See found Twitter handles with confidence scores
3. **Approve/Reject:** Manually approve uncertain matches
4. **Auto-Update:** Enable to automatically update high-confidence matches
5. **Background:** Scheduler runs every 6 hours overnight

---

## RATE LIMITING NOTES

- Twitter API has rate limits (depends on your plan)
- The agent waits 1 second between coach searches
- Max 50 coaches per batch to avoid hitting limits
- Consider your API tier when setting batch sizes

---

## GIVE THIS TO REPLIT AI

Copy this entire file and paste it to Replit AI to implement the Research Agent feature.

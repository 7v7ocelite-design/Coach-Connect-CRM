# GM DISCOVERY & FEATURED CONTACTS SYSTEM

## OVERVIEW

College football GMs (General Managers / Directors of Player Personnel) are the **most important contacts** for transfer portal players. They:
- Manage roster construction
- Handle NIL coordination
- Lead portal recruiting strategy
- Make scholarship decisions

This feature will:
1. **Identify GMs** in your existing database
2. **AI-crawl Twitter** to discover GMs not in your database
3. **Star/Feature GMs** in a special prominent section
4. **Make GMs easily searchable** and contactable

---

## GM TITLE VARIATIONS

GMs go by many titles - the AI needs to recognize all of these:

```typescript
// server/services/gm-discovery.ts

export const GM_TITLES = [
  // Primary GM titles
  'General Manager',
  'GM',
  'Director of Player Personnel',
  'VP of Player Personnel',
  'Vice President of Player Personnel',
  'Director of Football Operations',
  'VP of Football Operations',
  'Chief of Staff',
  'Director of Roster Management',
  'Assistant AD for Football',
  'Assistant Athletic Director for Football',
  'Director of Football Strategy',
  'Director of Scouting',
  'Director of Football Analytics',
  'Senior Director of Player Personnel',
  'Executive Director of Player Personnel',
  
  // Portal-specific roles
  'Director of Transfer Portal',
  'Transfer Portal Coordinator',
  'Director of NIL',
  'NIL Coordinator',
  
  // Operations roles that often handle roster
  'Director of On-Campus Recruiting',
  'Director of Football Recruiting',
  'Recruiting Coordinator', // Sometimes doubles as roster manager
];

// Keywords that indicate GM-level responsibility
export const GM_KEYWORDS = [
  'roster',
  'portal',
  'personnel',
  'NIL',
  'scholarship',
  'recruiting operations',
  'player acquisition',
  'roster management',
];
```

---

## DATABASE SCHEMA UPDATES

Add GM-specific fields to coaches table:

```typescript
// Add to shared/schema.ts

// Add these fields to the coaches table:
isGM: boolean('is_gm').default(false),           // Is this person a GM/Personnel Director?
gmVerified: boolean('gm_verified').default(false), // Has this been verified?
gmPriority: integer('gm_priority').default(0),    // 1 = Primary GM, 2 = Assistant, etc.
gmNotes: text('gm_notes'),                        // Notes about their role/responsibilities
featuredContact: boolean('featured_contact').default(false), // Show in featured section?

// Create a separate GM tracking table for discovery
export const gmDiscovery = pgTable('gm_discovery', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id').references(() => schools.id),
  schoolName: text('school_name').notNull(),
  
  // Discovered GM info
  gmName: text('gm_name'),
  gmTitle: text('gm_title'),
  gmEmail: text('gm_email'),
  gmTwitter: text('gm_twitter'),
  gmPhone: text('gm_phone'),
  
  // Discovery metadata
  discoverySource: text('discovery_source'), // 'twitter', 'website', 'manual'
  tweetUrl: text('tweet_url'),               // Source tweet if discovered via Twitter
  confidence: real('confidence'),             // 0-1 confidence score
  
  // Status
  status: text('status').default('pending'), // pending, verified, rejected, added_to_db
  verifiedBy: text('verified_by'),
  verifiedAt: timestamp('verified_at'),
  
  // Timestamps
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
```

---

## FEATURE 1: Identify GMs in Existing Database

Scan your current coaches table and flag GMs:

```typescript
// server/services/gm-identifier.ts

import { db } from '../db';
import { coaches } from '@shared/schema';
import { ilike, or, eq } from 'drizzle-orm';
import { GM_TITLES } from './gm-discovery';

export async function identifyExistingGMs(): Promise<{
  identified: number;
  coaches: any[];
}> {
  // Build OR conditions for all GM titles
  const titleConditions = GM_TITLES.map(title => 
    ilike(coaches.positionTitle, `%${title}%`)
  );
  
  // Find coaches with GM-like titles
  const potentialGMs = await db.select()
    .from(coaches)
    .where(or(...titleConditions));
  
  console.log(`[GM] Found ${potentialGMs.length} potential GMs in database`);
  
  // Update them as GMs
  for (const coach of potentialGMs) {
    const priority = determineGMPriority(coach.positionTitle);
    
    await db.update(coaches)
      .set({ 
        isGM: true,
        gmPriority: priority,
        featuredContact: priority === 1, // Primary GMs are featured
        updatedAt: new Date(),
      })
      .where(eq(coaches.id, coach.id));
  }
  
  return {
    identified: potentialGMs.length,
    coaches: potentialGMs,
  };
}

function determineGMPriority(title: string): number {
  const lowerTitle = title.toLowerCase();
  
  // Priority 1: Primary GM/Personnel Director
  if (
    lowerTitle.includes('general manager') ||
    lowerTitle.includes('director of player personnel') ||
    lowerTitle.includes('vp of player personnel') ||
    lowerTitle.includes('chief of staff')
  ) {
    return 1;
  }
  
  // Priority 2: Football Operations
  if (
    lowerTitle.includes('director of football operations') ||
    lowerTitle.includes('director of roster') ||
    lowerTitle.includes('director of scouting')
  ) {
    return 2;
  }
  
  // Priority 3: Recruiting/Portal specific
  if (
    lowerTitle.includes('transfer portal') ||
    lowerTitle.includes('recruiting coordinator') ||
    lowerTitle.includes('nil')
  ) {
    return 3;
  }
  
  return 4; // Other GM-adjacent roles
}
```

---

## FEATURE 2: AI Twitter Crawler for GM Discovery

Search Twitter to find GMs not in your database:

```typescript
// server/services/gm-twitter-crawler.ts

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { schools, gmDiscovery } from '@shared/schema';

const anthropic = new Anthropic();

export class GMTwitterCrawler {
  private twitterBearerToken: string;
  
  constructor() {
    this.twitterBearerToken = process.env.TWITTER_BEARER_TOKEN || '';
  }

  /**
   * Search Twitter for a school's GM/Personnel Director
   */
  async searchForSchoolGM(schoolName: string): Promise<{
    found: boolean;
    gmName?: string;
    gmTitle?: string;
    gmTwitter?: string;
    confidence: number;
    tweetUrl?: string;
    reasoning: string;
  }> {
    // Search queries to try
    const searchQueries = [
      `"${schoolName}" "general manager" football`,
      `"${schoolName}" "director of player personnel"`,
      `"${schoolName}" "director of football operations"`,
      `"${schoolName}" football "chief of staff"`,
      `"${schoolName}" football GM hired`,
    ];
    
    let allTweets: any[] = [];
    
    for (const query of searchQueries) {
      try {
        const response = await fetch(
          `https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=20&tweet.fields=author_id,created_at,text&expansions=author_id&user.fields=name,username,verified,description`,
          {
            headers: {
              'Authorization': `Bearer ${this.twitterBearerToken}`,
            },
          }
        );
        
        if (response.ok) {
          const data = await response.json();
          if (data.data) {
            allTweets.push(...data.data.map((t: any) => ({
              ...t,
              query,
              users: data.includes?.users || [],
            })));
          }
        }
        
        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error(`[GM Crawler] Search error for "${query}":`, error);
      }
    }
    
    if (allTweets.length === 0) {
      return {
        found: false,
        confidence: 0,
        reasoning: 'No tweets found mentioning GM/personnel roles',
      };
    }
    
    // Use AI to analyze tweets and extract GM info
    const analysis = await this.analyzeGMTweets(schoolName, allTweets);
    
    return analysis;
  }

  /**
   * Use AI to analyze tweets and identify GM
   */
  async analyzeGMTweets(schoolName: string, tweets: any[]): Promise<{
    found: boolean;
    gmName?: string;
    gmTitle?: string;
    gmTwitter?: string;
    confidence: number;
    tweetUrl?: string;
    reasoning: string;
  }> {
    const tweetTexts = tweets.slice(0, 10).map((t, i) => 
      `Tweet ${i + 1}: "${t.text}"`
    ).join('\n\n');
    
    const prompt = `
You are identifying the General Manager or Director of Player Personnel for ${schoolName} football.

Analyze these tweets and determine:
1. Is there a clear GM/Personnel Director mentioned for ${schoolName}?
2. What is their full name?
3. What is their exact title?
4. What is their Twitter handle (if mentioned)?

Tweets:
${tweetTexts}

GM-equivalent titles include:
- General Manager
- Director of Player Personnel  
- Director of Football Operations
- Chief of Staff
- VP of Football Operations
- Director of Roster Management

Respond in JSON:
{
  "found": true/false,
  "gmName": "Full Name" or null,
  "gmTitle": "Exact Title" or null,
  "gmTwitter": "@handle" or null,
  "confidence": 0.0-1.0,
  "reasoning": "Brief explanation",
  "sourceTweetIndex": 1-10 (which tweet had the info)
}

Only return found=true if you're confident this is a real GM/personnel role, not just a mention.
`;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }],
      });
      
      const content = response.content[0];
      if (content.type !== 'text') {
        return { found: false, confidence: 0, reasoning: 'AI response error' };
      }
      
      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return { found: false, confidence: 0, reasoning: 'Could not parse AI response' };
      }
      
      const result = JSON.parse(jsonMatch[0]);
      
      // Add tweet URL if we found something
      if (result.found && result.sourceTweetIndex) {
        const sourceTweet = tweets[result.sourceTweetIndex - 1];
        if (sourceTweet) {
          result.tweetUrl = `https://twitter.com/i/status/${sourceTweet.id}`;
        }
      }
      
      return {
        found: result.found || false,
        gmName: result.gmName,
        gmTitle: result.gmTitle,
        gmTwitter: result.gmTwitter?.replace('@', ''),
        confidence: result.confidence || 0,
        tweetUrl: result.tweetUrl,
        reasoning: result.reasoning || '',
      };
    } catch (error) {
      console.error('[GM Crawler] AI analysis error:', error);
      return { found: false, confidence: 0, reasoning: 'AI analysis failed' };
    }
  }

  /**
   * Crawl all schools missing GMs
   */
  async crawlAllSchoolsForGMs(limit: number = 20): Promise<{
    processed: number;
    found: number;
    results: any[];
  }> {
    // Get schools that don't have a GM in the database
    const schoolsWithoutGM = await db.select()
      .from(schools)
      .where(/* no GM condition - would need a subquery or join */)
      .limit(limit);
    
    // For now, just get all schools and check
    const allSchools = await db.select().from(schools).limit(limit);
    
    const results: any[] = [];
    let found = 0;
    
    for (const school of allSchools) {
      console.log(`[GM Crawler] Searching for GM at ${school.name}...`);
      
      const result = await this.searchForSchoolGM(school.name);
      
      if (result.found && result.confidence >= 0.7) {
        found++;
        
        // Save to discovery table for review
        await db.insert(gmDiscovery).values({
          schoolId: school.id,
          schoolName: school.name,
          gmName: result.gmName,
          gmTitle: result.gmTitle,
          gmTwitter: result.gmTwitter,
          tweetUrl: result.tweetUrl,
          confidence: result.confidence,
          discoverySource: 'twitter',
          status: 'pending',
        });
      }
      
      results.push({
        school: school.name,
        ...result,
      });
      
      // Rate limiting between schools
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    return {
      processed: allSchools.length,
      found,
      results,
    };
  }
}

export const gmCrawler = new GMTwitterCrawler();
```

---

## FEATURE 3: GM Featured Section in UI

Create a prominent "Key Contacts" section showing GMs:

```tsx
// client/src/components/FeaturedGMs.tsx

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Star, Mail, Twitter, Phone, Building } from 'lucide-react';
import CoachContactButtons from './CoachContactButtons';

interface GM {
  id: string;
  firstName: string;
  lastName: string;
  positionTitle: string;
  schoolName: string;
  email: string | null;
  twitter: string | null;
  phone: string | null;
  gmPriority: number;
  conference: string;
  division: string;
}

export default function FeaturedGMs() {
  const { data, isLoading } = useQuery({
    queryKey: ['featured-gms'],
    queryFn: async () => {
      const res = await fetch('/api/coaches/gms?featured=true', {
        credentials: 'include',
      });
      return res.json();
    },
  });

  const gms: GM[] = data?.gms || [];

  return (
    <Card className="border-2 border-yellow-400 bg-gradient-to-br from-yellow-50 to-amber-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
          <span>Key Contacts - General Managers</span>
          <Badge className="bg-yellow-500 text-black ml-2">
            {gms.length} GMs
          </Badge>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          GMs and Directors of Player Personnel - the most important contacts for portal players
        </p>
      </CardHeader>
      
      <CardContent>
        {isLoading ? (
          <p className="text-muted-foreground">Loading GMs...</p>
        ) : gms.length === 0 ? (
          <p className="text-muted-foreground">No GMs found yet. Run GM Discovery to find them.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {gms.map((gm) => (
              <GMCard key={gm.id} gm={gm} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function GMCard({ gm }: { gm: GM }) {
  return (
    <Card className="border border-yellow-200 hover:border-yellow-400 hover:shadow-lg transition-all">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div>
            <div className="flex items-center gap-1">
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <h4 className="font-bold">{gm.firstName} {gm.lastName}</h4>
            </div>
            <p className="text-sm font-medium text-yellow-700">{gm.positionTitle}</p>
          </div>
          {gm.gmPriority === 1 && (
            <Badge className="bg-yellow-500 text-black text-xs">PRIMARY</Badge>
          )}
        </div>
        
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
          <Building className="h-4 w-4" />
          <span>{gm.schoolName}</span>
          <Badge variant="outline" className="text-xs">{gm.conference}</Badge>
        </div>
        
        {/* Contact Buttons */}
        <div className="pt-2 border-t">
          <CoachContactButtons 
            coach={{
              firstName: gm.firstName,
              lastName: gm.lastName,
              email: gm.email,
              twitter: gm.twitter,
              phone: gm.phone,
              schoolName: gm.schoolName,
            }}
            size="sm"
          />
        </div>
      </CardContent>
    </Card>
  );
}
```

---

## FEATURE 4: GM Search & Filter

Add GM-specific search in the coach database:

```tsx
// Add to coach database filters

<div className="flex items-center gap-2">
  <Switch 
    id="gm-only"
    checked={showGMsOnly}
    onCheckedChange={setShowGMsOnly}
  />
  <Label htmlFor="gm-only" className="flex items-center gap-1">
    <Star className="h-4 w-4 text-yellow-500" />
    GMs & Personnel Directors Only
  </Label>
</div>

// Filter in query
const filteredCoaches = coaches.filter(coach => {
  if (showGMsOnly && !coach.isGM) return false;
  // ... other filters
  return true;
});
```

---

## FEATURE 5: GM Discovery Admin Dashboard

Admin interface to run GM discovery and review results:

```tsx
// client/src/components/admin/GMDiscoveryDashboard.tsx

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Star, Search, Check, X, RefreshCw, Loader2 } from 'lucide-react';

export default function GMDiscoveryDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get pending GM discoveries
  const { data: discoveries, isLoading } = useQuery({
    queryKey: ['gm-discoveries'],
    queryFn: async () => {
      const res = await fetch('/api/admin/gm-discovery/pending', {
        credentials: 'include',
      });
      return res.json();
    },
  });

  // Get GM stats
  const { data: stats } = useQuery({
    queryKey: ['gm-stats'],
    queryFn: async () => {
      const res = await fetch('/api/admin/gm-discovery/stats', {
        credentials: 'include',
      });
      return res.json();
    },
  });

  // Run GM identification on existing database
  const identifyMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/gm-discovery/identify-existing', {
        method: 'POST',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: 'GMs Identified',
        description: `Found ${data.identified} GMs in existing database`,
      });
      queryClient.invalidateQueries({ queryKey: ['gm-stats'] });
    },
  });

  // Run Twitter crawler
  const crawlMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/gm-discovery/crawl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ limit: 20 }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: 'Crawl Complete',
        description: `Searched ${data.processed} schools, found ${data.found} GMs`,
      });
      queryClient.invalidateQueries({ queryKey: ['gm-discoveries'] });
    },
  });

  // Approve discovered GM
  const approveMutation = useMutation({
    mutationFn: async (discoveryId: string) => {
      const res = await fetch(`/api/admin/gm-discovery/${discoveryId}/approve`, {
        method: 'POST',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'GM Approved', description: 'Added to database' });
      queryClient.invalidateQueries({ queryKey: ['gm-discoveries'] });
      queryClient.invalidateQueries({ queryKey: ['gm-stats'] });
    },
  });

  // Reject discovered GM
  const rejectMutation = useMutation({
    mutationFn: async (discoveryId: string) => {
      const res = await fetch(`/api/admin/gm-discovery/${discoveryId}/reject`, {
        method: 'POST',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gm-discoveries'] });
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Star className="h-6 w-6 text-yellow-500" />
          GM Discovery
        </h2>
        <p className="text-muted-foreground">
          Find and verify General Managers and Directors of Player Personnel
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold text-yellow-600">{stats?.totalGMs || 0}</p>
            <p className="text-sm text-muted-foreground">Verified GMs</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold text-blue-600">{stats?.schoolsWithGM || 0}</p>
            <p className="text-sm text-muted-foreground">Schools with GM</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold text-orange-600">{stats?.pendingReview || 0}</p>
            <p className="text-sm text-muted-foreground">Pending Review</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold text-gray-600">{stats?.schoolsWithoutGM || 0}</p>
            <p className="text-sm text-muted-foreground">Schools Missing GM</p>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Discovery Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-4">
          <Button
            onClick={() => identifyMutation.mutate()}
            disabled={identifyMutation.isPending}
          >
            {identifyMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Scan Existing Database
          </Button>
          
          <Button
            onClick={() => crawlMutation.mutate()}
            disabled={crawlMutation.isPending}
            variant="outline"
          >
            {crawlMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Search className="h-4 w-4 mr-2" />
            )}
            Crawl Twitter for GMs
          </Button>
        </CardContent>
      </Card>

      {/* Pending Discoveries */}
      <Card>
        <CardHeader>
          <CardTitle>Pending GM Discoveries</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : discoveries?.discoveries?.length === 0 ? (
            <p className="text-muted-foreground">No pending discoveries. Run a crawl!</p>
          ) : (
            <div className="space-y-3">
              {discoveries?.discoveries?.map((discovery: any) => (
                <div
                  key={discovery.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold">{discovery.gmName}</h4>
                      <Badge>{discovery.gmTitle}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {discovery.schoolName}
                    </p>
                    {discovery.gmTwitter && (
                      <p className="text-sm text-blue-500">@{discovery.gmTwitter}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {Math.round(discovery.confidence * 100)}% confidence
                    </p>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => approveMutation.mutate(discovery.id)}
                    >
                      <Check className="h-4 w-4 mr-1" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      onClick={() => rejectMutation.mutate(discovery.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## API ROUTES

```typescript
// server/routes.ts

import { gmCrawler } from './services/gm-twitter-crawler';
import { identifyExistingGMs } from './services/gm-identifier';

// Get featured GMs
app.get('/api/coaches/gms', async (req, res) => {
  const { featured } = req.query;
  
  let query = db.select().from(coaches).where(eq(coaches.isGM, true));
  
  if (featured === 'true') {
    query = query.where(eq(coaches.featuredContact, true));
  }
  
  const gms = await query.orderBy(asc(coaches.gmPriority));
  
  res.json({ success: true, gms });
});

// Admin: Identify GMs in existing database
app.post('/api/admin/gm-discovery/identify-existing', requireAdmin, async (req, res) => {
  try {
    const result = await identifyExistingGMs();
    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Crawl Twitter for GMs
app.post('/api/admin/gm-discovery/crawl', requireAdmin, async (req, res) => {
  try {
    const { limit = 20 } = req.body;
    const result = await gmCrawler.crawlAllSchoolsForGMs(limit);
    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Get pending discoveries
app.get('/api/admin/gm-discovery/pending', requireAdmin, async (req, res) => {
  const discoveries = await db.select()
    .from(gmDiscovery)
    .where(eq(gmDiscovery.status, 'pending'))
    .orderBy(desc(gmDiscovery.confidence));
  
  res.json({ success: true, discoveries });
});

// Admin: Get GM stats
app.get('/api/admin/gm-discovery/stats', requireAdmin, async (req, res) => {
  const [totalGMs] = await db.select({ count: sql`COUNT(*)` })
    .from(coaches)
    .where(eq(coaches.isGM, true));
  
  const [pending] = await db.select({ count: sql`COUNT(*)` })
    .from(gmDiscovery)
    .where(eq(gmDiscovery.status, 'pending'));
  
  // Schools with GM
  const schoolsWithGM = await db.selectDistinct({ name: coaches.schoolName })
    .from(coaches)
    .where(eq(coaches.isGM, true));
  
  const [totalSchools] = await db.select({ count: sql`COUNT(*)` }).from(schools);
  
  res.json({
    success: true,
    totalGMs: Number(totalGMs.count),
    schoolsWithGM: schoolsWithGM.length,
    pendingReview: Number(pending.count),
    schoolsWithoutGM: Number(totalSchools.count) - schoolsWithGM.length,
  });
});

// Admin: Approve GM discovery
app.post('/api/admin/gm-discovery/:id/approve', requireAdmin, async (req, res) => {
  const { id } = req.params;
  
  const [discovery] = await db.select()
    .from(gmDiscovery)
    .where(eq(gmDiscovery.id, Number(id)));
  
  if (!discovery) {
    return res.status(404).json({ error: 'Discovery not found' });
  }
  
  // Add to coaches table
  await db.insert(coaches).values({
    firstName: discovery.gmName?.split(' ')[0] || '',
    lastName: discovery.gmName?.split(' ').slice(1).join(' ') || '',
    positionTitle: discovery.gmTitle,
    schoolName: discovery.schoolName,
    email: discovery.gmEmail,
    twitter: discovery.gmTwitter,
    phone: discovery.gmPhone,
    isGM: true,
    gmPriority: 1,
    featuredContact: true,
  });
  
  // Update discovery status
  await db.update(gmDiscovery)
    .set({ status: 'added_to_db', verifiedAt: new Date() })
    .where(eq(gmDiscovery.id, Number(id)));
  
  res.json({ success: true });
});

// Admin: Reject GM discovery
app.post('/api/admin/gm-discovery/:id/reject', requireAdmin, async (req, res) => {
  const { id } = req.params;
  
  await db.update(gmDiscovery)
    .set({ status: 'rejected' })
    .where(eq(gmDiscovery.id, Number(id)));
  
  res.json({ success: true });
});
```

---

## SUMMARY

| Feature | Description |
|---------|-------------|
| **GM Identification** | Scan existing database for GM titles |
| **Twitter Crawler** | Search Twitter for GMs by school |
| **AI Verification** | Claude analyzes tweets to verify GM info |
| **Featured Section** | Star-boxed GM cards on dashboard |
| **GM Filter** | Toggle to show only GMs in coach database |
| **Admin Dashboard** | Review and approve discovered GMs |
| **Priority Levels** | Primary GM (1), Operations (2), Recruiting (3) |

---

## GIVE TO REPLIT AI

Copy this prompt to implement the GM Discovery system with featured contacts and Twitter crawling.

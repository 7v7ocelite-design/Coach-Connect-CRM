# REALISTIC COACH DATABASE DESIGN

## THE TRUTH: What Data Can We Actually Provide?

### ✅ DATA WE HAVE (From Green Book + Schools Table)
| Field | Source | Reliability |
|-------|--------|-------------|
| Coach Name | Green Book Import | ✅ High |
| School Name | Green Book Import | ✅ High |
| Position/Title | Green Book Import | ✅ High |
| Email | Green Book Import | ⚠️ Medium (may be outdated) |
| Phone | Green Book Import | ⚠️ Medium (may be outdated) |
| Twitter Handle | Green Book + AI Research | ⚠️ Medium |
| Division | Schools Table | ✅ High |
| Conference | Schools Table | ✅ High |
| State/Location | Schools Table | ✅ High |
| School Colors | Schools Table | ✅ High |
| Mascot | Schools Table | ✅ High |

### ✅ DATA WE CAN GET VIA API (Real-time)
| Field | Source | Reliability |
|-------|--------|-------------|
| Coach's Recent Tweets | Twitter API | ✅ High (if handle exists) |
| School/Coach News | Google Search API | ✅ High |
| School Website | Schools Table | ✅ High |

### ✅ DATA WE CAN TRACK OURSELVES
| Field | Source | Reliability |
|-------|--------|-------------|
| Times Viewed | Our App | ✅ High |
| Times Saved | Our App | ✅ High |
| Times Contacted | Our App | ✅ High |
| Last Verified Date | Admin Action | ✅ High |

### ❌ DATA WE CANNOT RELIABLY GET (Without Manual Entry)
| Field | Why We Can't Get It |
|-------|---------------------|
| Career Wins/Losses | No free API, would need scraping or manual |
| Years Experience | No API, would need manual research |
| NFL Placements | No API, would need manual research |
| Transfer Count | Would need On3/247 scraping or manual |
| Portal Activity Level | Would need manual assessment |
| Hiring Mode | Would need manual assessment |
| Position Needs | Would need coach communication |
| Match Score % | Would be AI GUESSING, not real data |
| Destination Probability | Would be ESTIMATES, not guarantees |

---

## REALISTIC DATABASE SCHEMA

### Coaches Table - ONLY REAL FIELDS

```sql
-- Fields we ACTUALLY have data for
CREATE TABLE coaches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- From Green Book (REAL DATA)
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  school_name TEXT NOT NULL,
  position_title TEXT,
  email TEXT,
  phone TEXT,
  twitter TEXT,
  is_gm BOOLEAN DEFAULT FALSE,
  
  -- Admin-entered (OPTIONAL - only if manually verified)
  years_experience INTEGER,        -- Admin can add if known
  bio TEXT,                        -- Admin can add
  photo_url TEXT,                  -- Admin can add
  
  -- System tracking (REAL DATA)
  times_viewed INTEGER DEFAULT 0,
  times_saved INTEGER DEFAULT 0,
  times_contacted INTEGER DEFAULT 0,
  
  -- Verification (REAL DATA)
  last_verified TIMESTAMP,
  verified_by TEXT,                -- Which admin verified
  verification_notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Schools Table - REAL DATA ONLY

```sql
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  
  -- Classification (REAL - we set this)
  division TEXT NOT NULL,          -- FBS, FCS, D2, D3, NAIA, JUCO
  conference TEXT,
  
  -- Location (REAL)
  city TEXT,
  state TEXT,
  address TEXT,
  
  -- Branding (REAL)
  mascot TEXT,
  colors TEXT,                     -- "Blue, Gold"
  
  -- Links (REAL)
  website TEXT,
  twitter TEXT,
  facebook TEXT,
  instagram TEXT,
  
  -- Admin tracking
  last_updated TIMESTAMP DEFAULT NOW()
);
```

---

## REALISTIC COACH CARD DESIGN

### What We SHOW (Real Data Only)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  JAMES WILSON                                         [♥ Save]  │
│  South Dakota State  •  Missouri Valley                         │
│                                                                 │
│  [FCS]  [Offensive Line Coach]                                  │
│                                                                 │
│  📍 Brookings, SD                                               │
│                                                                 │
│  ─────────────────────────────────────────────────────────────  │
│                                                                 │
│  CONTACT INFORMATION                                            │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ ✉ jwilson@sdstate.edu                    [Copy] [Email] │   │
│  │ 📞 (605) 555-0198                        [Copy] [Call]  │   │
│  │ 𝕏 @CoachWilson                           [Copy] [View]  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  📰 RECENT NEWS (Google Search)                    [Refresh 🔄] │
│  • "SDSU football prepares for spring" - 2 days ago            │
│  • "Jackrabbits add transfer OL" - 1 week ago                  │
│                                                                 │
│  🐦 RECENT TWEETS                                  [View All →] │
│  @CoachWilson • 3 hours ago                                    │
│  "Great day of practice! #GoJacks"                             │
│                                                                 │
│  ─────────────────────────────────────────────────────────────  │
│                                                                 │
│  [View School Profile]  [Contact Coach →]                       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### What We DON'T Show (Because It Would Be Fake)

❌ ~~W-L: 89-45~~ - We don't have this data
❌ ~~NFL: 15~~ - We don't have this data  
❌ ~~YRS: 12~~ - We don't have this data
❌ ~~Portal Activity: High~~ - We don't have this data
❌ ~~Hiring Mode: Rebuilding~~ - We don't have this data
❌ ~~Match Score: 73%~~ - This would be AI guessing
❌ ~~Transfer Count: 22~~ - We don't have this data

---

## REALISTIC USER DASHBOARD

### What We CAN Show

```
┌─────────────────────────────────────────────────────────────────────────┐
│                                                                         │
│  YOUR PORTAL HUB                                                        │
│                                                                         │
│  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐           │
│  │ COACHES VIEWED  │ │ SAVED COACHES   │ │ CONTACTED       │           │
│  │ 👁 24           │ │ ♥ 8             │ │ ✉ 3             │           │
│  │ This Week       │ │ Total           │ │ This Month      │           │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘           │
│                                                                         │
│  ─────────────────────────────────────────────────────────────────────  │
│                                                                         │
│  📚 PORTAL EDUCATION (From Your Research)                               │
│                                                                         │
│  Based on historical data for your position and division:               │
│                                                                         │
│  💡 INSIGHTS FOR D2 OFFENSIVE LINEMEN                                   │
│  • OL/DL positions see +20% snap increase after transfer               │
│  • ~70% of D2 portal entrants remain uncommitted                       │
│  • 11% of D2 players successfully move up to D1                        │
│  • FCS and D2 have HIGH DEMAND for trench positions                    │
│                                                                         │
│  ⚠️ THINGS TO CONSIDER                                                  │
│  • Contact coaches BEFORE entering the portal                          │
│  • Build relationships, don't mass-email                               │
│  • Have backup options at multiple levels                              │
│                                                                         │
│  [Read Full Research Guide →]                                           │
│                                                                         │
│  ─────────────────────────────────────────────────────────────────────  │
│                                                                         │
│  🔍 FIND COACHES                                                        │
│                                                                         │
│  [Division ▼] [Conference ▼] [Position ▼] [State ▼]                    │
│                                                                         │
│  [Search Coaches →]                                                     │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### What We DON'T Show (Because It Would Be Unreliable)

❌ ~~Match Score: 73%~~ - AI can't accurately predict coach interest
❌ ~~Destination Probability: FCS 47%~~ - These are ESTIMATES not facts
❌ ~~Coaches Looking for Your Position~~ - We don't KNOW who's looking
❌ ~~Position Demand Index~~ - Would need real-time roster data we don't have

---

## WHAT WE CAN DO WITH APIs

### Twitter API - REAL VALUE

```typescript
// Get coach's actual tweets
async function getCoachTweets(twitterHandle: string) {
  // Returns REAL tweets from the coach
  // User can see:
  // - What coach is posting about
  // - If they're actively recruiting
  // - Their communication style
  // - If they mention portal/transfers
}
```

**Real Value:** Users see the coach's actual voice and activity

### Google Search API - REAL VALUE

```typescript
// Get real news about coach/school
async function getCoachNews(coachName: string, schoolName: string) {
  // Returns REAL news articles
  // User can see:
  // - Recent coaching changes
  // - Team performance news
  // - Transfer announcements
  // - Program updates
}
```

**Real Value:** Users get real, current news about programs

---

## HONEST "RESEARCH INSIGHTS" SECTION

Instead of fake match scores, show EDUCATIONAL content from your research:

```tsx
// ResearchInsights.tsx

function ResearchInsights({ userPosition, userDivision }: Props) {
  // Pull from your uploaded research document
  const insights = getResearchInsights(userPosition, userDivision);
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>📚 Portal Research Insights</CardTitle>
        <p className="text-sm text-muted-foreground">
          Based on historical transfer data (not predictions)
        </p>
      </CardHeader>
      <CardContent>
        {/* Show FACTS from your research, not predictions */}
        <div className="space-y-3">
          <InsightItem 
            icon="📊"
            title="Historical Success Rates"
            content={`${userDivision} players who transfer: ${insights.historicalSuccessRate}% find new homes`}
          />
          <InsightItem
            icon="💪"
            title="Position Demand"
            content={insights.positionDemandFact}
          />
          <InsightItem
            icon="⚠️"
            title="Risk Factor"
            content={`${insights.uncommittedRate}% of ${userDivision} portal entrants remain uncommitted`}
          />
        </div>
        
        <Alert className="mt-4">
          <AlertDescription>
            These are historical statistics, not predictions about YOUR outcome.
            Your results depend on your tape, relationships, and timing.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
```

---

## REVISED FEATURE LIST

### ✅ FEATURES WE CAN BUILD (Real Data)

| Feature | Data Source | Value to User |
|---------|-------------|---------------|
| Coach Directory | Green Book | Find coach contact info |
| School Profiles | Schools Table | Learn about programs |
| Coach Tweets | Twitter API | See coach's real activity |
| Program News | Google Search API | Stay informed on programs |
| Save Coaches | Our Database | Build contact list |
| Track Contacts | Our Database | Manage outreach |
| Research Library | Your PDF | Educational content |
| Email Templates | Static Content | Help with outreach |

### ❌ FEATURES WE SHOULDN'T BUILD (Would Be Fake)

| Feature | Why Not |
|---------|---------|
| AI Match Score | Can't predict coach interest |
| Destination Probability % | Would be guessing |
| "Coaches Looking for You" | We don't know who's looking |
| Portal Activity Level | We don't have this data |
| Hiring Mode | We don't have this data |
| Win/Loss Records | We don't have this data |
| NFL Placement Counts | We don't have this data |

---

## HONEST VALUE PROPOSITION

### What CFB Portal Actually Provides:

1. **📇 Contact Database** - Verified coach emails, phones, Twitter handles
2. **🏫 School Information** - Division, conference, location, branding
3. **🐦 Live Coach Activity** - Real tweets from coaches (Twitter API)
4. **📰 Program News** - Real news articles (Google Search API)
5. **📚 Education** - Research-backed insights about portal trends
6. **📝 Outreach Tools** - Email templates, contact tracking
7. **💾 Organization** - Save coaches, track who you've contacted

### What CFB Portal Does NOT Provide:

- ❌ Guarantees about your transfer success
- ❌ Knowledge of which coaches want you
- ❌ Accurate predictions of where you'll land
- ❌ Real-time roster needs at every school

---

## REVISED SUPABASE SCHEMA (Honest Version)

```sql
-- Coaches table - REAL DATA ONLY
CREATE TABLE coaches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Core info (from Green Book)
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  school_name TEXT NOT NULL REFERENCES schools(name),
  position_title TEXT,
  
  -- Contact (from Green Book + AI Research)
  email TEXT,
  phone TEXT,
  twitter TEXT,
  
  -- Classification
  is_gm BOOLEAN DEFAULT FALSE,
  is_head_coach BOOLEAN DEFAULT FALSE,
  
  -- Optional admin-entered data (clearly marked as manual)
  bio TEXT,
  photo_url TEXT,
  admin_notes TEXT,  -- Internal notes
  
  -- Verification tracking
  email_verified BOOLEAN DEFAULT FALSE,
  email_verified_at TIMESTAMP,
  twitter_verified BOOLEAN DEFAULT FALSE,
  twitter_verified_at TIMESTAMP,
  last_verified TIMESTAMP,
  verified_by TEXT,
  
  -- Usage tracking (WE generate this)
  view_count INTEGER DEFAULT 0,
  save_count INTEGER DEFAULT 0,
  contact_count INTEGER DEFAULT 0,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- User interactions (WE track this)
CREATE TABLE user_coach_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  coach_id UUID NOT NULL REFERENCES coaches(id),
  
  -- Actions we track
  viewed_at TIMESTAMP,
  saved BOOLEAN DEFAULT FALSE,
  saved_at TIMESTAMP,
  contacted BOOLEAN DEFAULT FALSE,
  contacted_at TIMESTAMP,
  contact_method TEXT,  -- 'email', 'phone', 'twitter'
  
  -- User's own notes
  user_notes TEXT,
  user_rating INTEGER,  -- 1-5 stars if they want
  
  created_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(user_id, coach_id)
);

-- Cache for API results
CREATE TABLE coach_data_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID REFERENCES coaches(id),
  
  -- Twitter cache
  tweets JSONB,
  tweets_fetched_at TIMESTAMP,
  
  -- Google News cache  
  news_items JSONB,
  news_fetched_at TIMESTAMP,
  
  -- Cache expiration
  expires_at TIMESTAMP
);
```

---

## GIVE THIS TO SIGMA FOR FIGMA

**Key Message:** Design a coach directory app that shows:

1. **Coach Contact Cards** with:
   - Name, school, position
   - Division & conference badges
   - Contact buttons (email, phone, Twitter)
   - Save/favorite button
   - "View School" button

2. **School Profile Modal** with:
   - School name, mascot, colors
   - Division, conference, location
   - Website & social links
   - List of coaches at that school

3. **Twitter Feed Section** with:
   - Coach's recent tweets (real data from API)
   - "View on Twitter" link

4. **News Section** with:
   - Recent articles from Google Search
   - Links to full articles

5. **Research/Education Section** with:
   - Static content from research PDF
   - Historical statistics (not predictions)
   - Tips for portal success

**DO NOT DESIGN:**
- Match score percentages
- Destination probability charts
- "Coaches looking for you" sections
- Portal activity levels
- Win/loss records
- Any data we don't actually have

---

## SUMMARY

| Approach | Before (Fake) | After (Real) |
|----------|---------------|--------------|
| Match Score | "73% AI Match" | ❌ Removed |
| Destination | "47% FCS probability" | ❌ Removed |
| Activity | "High - 22 transfers" | ❌ Removed |
| W-L Record | "89-45" | ❌ Removed |
| Coach Tweets | ✅ Keep | ✅ Real Twitter API |
| Program News | ✅ Keep | ✅ Real Google API |
| Contact Info | ✅ Keep | ✅ From Green Book |
| Research Stats | Show as education | ✅ From your PDF |

**Build what's REAL. Remove what's FAKE.**

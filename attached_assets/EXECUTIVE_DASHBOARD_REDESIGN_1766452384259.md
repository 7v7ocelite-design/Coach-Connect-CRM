# EXECUTIVE SUMMARY DASHBOARD REDESIGN

## OVERVIEW

Redesign the Executive Summary dashboard to be a **player-centric command center** for college football players looking for opportunities in the transfer portal.

**Key Principles:**
1. **Personalized** - User sets their position, sees relevant opportunities
2. **Action-Oriented** - Not just stats, but actionable opportunities
3. **Real Data** - Powered by Twitter intel, Portal Tracker, and Coach Database
4. **One-Click Contact** - Email or tweet coaches directly from the app

---

## USER PROFILE SETUP

Before showing personalized data, prompt user for their profile:

```tsx
interface UserProfile {
  position: string;       // QB, RB, WR, TE, OL, DL, LB, DB, K/P
  currentSchool?: string; // Optional - where they're transferring from
  eligibility: string;    // Freshman, Sophomore, Junior, Senior, Grad
  preferredDivision: string[]; // FBS, FCS, D2, D3
  preferredConferences: string[]; // SEC, Big Ten, etc.
}
```

### Profile Setup Modal (First Visit):

```tsx
<Dialog open={!hasProfile}>
  <DialogContent className="max-w-md">
    <DialogHeader>
      <DialogTitle>🏈 Set Up Your Profile</DialogTitle>
      <DialogDescription>
        Tell us about yourself so we can show you relevant opportunities
      </DialogDescription>
    </DialogHeader>
    
    <div className="space-y-4">
      <div>
        <Label>Your Position</Label>
        <Select value={position} onValueChange={setPosition}>
          <SelectItem value="QB">Quarterback (QB)</SelectItem>
          <SelectItem value="RB">Running Back (RB)</SelectItem>
          <SelectItem value="WR">Wide Receiver (WR)</SelectItem>
          <SelectItem value="TE">Tight End (TE)</SelectItem>
          <SelectItem value="OL">Offensive Line (OL)</SelectItem>
          <SelectItem value="DL">Defensive Line (DL)</SelectItem>
          <SelectItem value="LB">Linebacker (LB)</SelectItem>
          <SelectItem value="DB">Defensive Back (DB)</SelectItem>
          <SelectItem value="K">Kicker (K)</SelectItem>
          <SelectItem value="P">Punter (P)</SelectItem>
        </Select>
      </div>
      
      <div>
        <Label>Eligibility</Label>
        <Select value={eligibility} onValueChange={setEligibility}>
          <SelectItem value="freshman">Freshman</SelectItem>
          <SelectItem value="sophomore">Sophomore</SelectItem>
          <SelectItem value="junior">Junior</SelectItem>
          <SelectItem value="senior">Senior</SelectItem>
          <SelectItem value="grad">Graduate Transfer</SelectItem>
        </Select>
      </div>
      
      <div>
        <Label>Preferred Division(s)</Label>
        <div className="flex flex-wrap gap-2">
          {['FBS', 'FCS', 'D2', 'D3'].map(div => (
            <Badge
              key={div}
              variant={selectedDivisions.includes(div) ? 'default' : 'outline'}
              className="cursor-pointer"
              onClick={() => toggleDivision(div)}
            >
              {div}
            </Badge>
          ))}
        </div>
      </div>
      
      <Button onClick={saveProfile} className="w-full">
        Save & View Opportunities
      </Button>
    </div>
  </DialogContent>
</Dialog>
```

---

## DASHBOARD LAYOUT

### Top Stats Row:

```tsx
<div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
  {/* Transfer Window Countdown */}
  <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200">
    <CardContent className="p-4 text-center">
      <Calendar className="h-6 w-6 mx-auto mb-2 text-yellow-600" />
      <p className="text-3xl font-bold text-yellow-700">{daysUntilPortal}</p>
      <p className="text-sm text-yellow-600">Days Until Portal Opens</p>
      <p className="text-xs text-muted-foreground">Jan 2 - Jan 16, 2026</p>
    </CardContent>
  </Card>
  
  {/* Opportunities at Your Position */}
  <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
    <CardContent className="p-4 text-center">
      <Target className="h-6 w-6 mx-auto mb-2 text-green-600" />
      <p className="text-3xl font-bold text-green-700">{positionOpportunities}</p>
      <p className="text-sm text-green-600">{userPosition} Opportunities</p>
      <p className="text-xs text-muted-foreground">Schools lost {userPosition}s this week</p>
    </CardContent>
  </Card>
  
  {/* Recent Coaching Changes */}
  <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
    <CardContent className="p-4 text-center">
      <Users className="h-6 w-6 mx-auto mb-2 text-blue-600" />
      <p className="text-3xl font-bold text-blue-700">{recentCoachingChanges}</p>
      <p className="text-sm text-blue-600">Coaching Changes</p>
      <p className="text-xs text-muted-foreground">Last 7 days</p>
    </CardContent>
  </Card>
  
  {/* Your Watchlist */}
  <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
    <CardContent className="p-4 text-center">
      <Star className="h-6 w-6 mx-auto mb-2 text-purple-600" />
      <p className="text-3xl font-bold text-purple-700">{watchlistCount}</p>
      <p className="text-sm text-purple-600">Schools Watching</p>
      <p className="text-xs text-muted-foreground">
        <a href="/watchlist" className="underline">View Watchlist →</a>
      </p>
    </CardContent>
  </Card>
</div>
```

---

### Hot Opportunities Section (Personalized):

```tsx
<Card className="mb-6 border-orange-200 bg-gradient-to-r from-orange-50 to-yellow-50">
  <CardHeader>
    <CardTitle className="flex items-center gap-2">
      <Flame className="h-5 w-5 text-orange-500" />
      Hot Opportunities for {userPosition}s
    </CardTitle>
    <CardDescription>
      Schools that recently lost players at your position or hired new coaches
    </CardDescription>
  </CardHeader>
  <CardContent>
    {hotOpportunities.length === 0 ? (
      <p className="text-muted-foreground text-center py-4">
        No hot opportunities right now. Check back soon!
      </p>
    ) : (
      <div className="space-y-3">
        {hotOpportunities.slice(0, 5).map((opp) => (
          <div
            key={opp.id}
            className="flex items-center justify-between p-3 bg-white rounded-lg border shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                <School className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <h4 className="font-semibold">{opp.schoolName}</h4>
                <p className="text-sm text-muted-foreground">
                  {opp.reason}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Badge variant="outline">{opp.conference}</Badge>
              <Badge className="bg-orange-100 text-orange-800">
                {opp.opportunityType}
              </Badge>
              <Button size="sm" variant="outline" onClick={() => viewSchool(opp.schoolId)}>
                View
              </Button>
            </div>
          </div>
        ))}
      </div>
    )}
    
    <div className="mt-4 text-center">
      <Button variant="link" onClick={() => navigate('/portal-tracker')}>
        View All Portal Activity →
      </Button>
    </div>
  </CardContent>
</Card>
```

---

### Two Column Layout - Coaching Carousel & Latest Intel:

```tsx
<div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
  {/* Coaching Carousel - Real Data from Twitter Intel */}
  <Card>
    <CardHeader>
      <CardTitle className="flex items-center justify-between">
        <span className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5" />
          Coaching Carousel
        </span>
        <Button variant="ghost" size="sm" onClick={refreshCoachingChanges}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </CardTitle>
      <CardDescription>Recent coaching changes = new opportunities</CardDescription>
    </CardHeader>
    <CardContent>
      {coachingChanges.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <RefreshCw className="h-8 w-8 mx-auto mb-2 animate-spin" />
          <p>Loading coaching changes...</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-64 overflow-y-auto">
          {coachingChanges.map((change) => (
            <div key={change.id} className="p-3 border rounded-lg">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{change.coachName}</p>
                  <p className="text-sm text-muted-foreground">
                    {change.fromSchool || '?'} → {change.toSchool || '?'}
                  </p>
                  <Badge variant="outline" className="mt-1">
                    {change.position}
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(change.createdAt), { addSuffix: true })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
      
      <Button variant="link" className="w-full mt-2" onClick={() => navigate('/intel')}>
        View All Coaching News →
      </Button>
    </CardContent>
  </Card>
  
  {/* Latest Portal Intel */}
  <Card>
    <CardHeader>
      <CardTitle className="flex items-center justify-between">
        <span className="flex items-center gap-2">
          <TrendingDown className="h-5 w-5" />
          Latest Portal Intel
        </span>
        <Button variant="ghost" size="sm" onClick={refreshPortalIntel}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </CardTitle>
      <CardDescription>Recent players entering the portal</CardDescription>
    </CardHeader>
    <CardContent>
      {portalEntries.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <Users className="h-8 w-8 mx-auto mb-2" />
          <p>No recent portal entries</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-64 overflow-y-auto">
          {portalEntries.map((entry) => (
            <div key={entry.id} className="p-3 border rounded-lg">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{entry.playerName}</p>
                  <p className="text-sm text-muted-foreground">
                    {entry.fromSchool} → {entry.toSchool || 'Portal'}
                  </p>
                  <Badge 
                    className={positionColors[entry.position] || 'bg-gray-100'}
                  >
                    {entry.position}
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
      
      <Button variant="link" className="w-full mt-2" onClick={() => navigate('/portal-tracker')}>
        View Portal Tracker →
      </Button>
    </CardContent>
  </Card>
</div>
```

---

### Market Composition & Watchlist Row:

```tsx
<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
  {/* Market Composition - Conference Breakdown */}
  <Card>
    <CardHeader>
      <CardTitle>Market Composition</CardTitle>
      <CardDescription>Coaches in database by conference</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="space-y-3">
        {conferenceStats.map((conf) => (
          <div key={conf.name} className="flex items-center gap-3">
            <span className="w-16 text-sm font-medium">{conf.name}</span>
            <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
              <div
                className="bg-yellow-500 h-full rounded-full"
                style={{ width: `${(conf.count / maxConferenceCount) * 100}%` }}
              />
            </div>
            <span className="text-sm text-muted-foreground w-12 text-right">
              {conf.count}
            </span>
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
  
  {/* Your Watchlist */}
  <Card>
    <CardHeader>
      <CardTitle className="flex items-center justify-between">
        <span className="flex items-center gap-2">
          <Star className="h-5 w-5 text-yellow-500" />
          Your Watchlist
        </span>
        <Button variant="outline" size="sm" onClick={() => navigate('/watchlist')}>
          Manage
        </Button>
      </CardTitle>
      <CardDescription>Schools you're tracking</CardDescription>
    </CardHeader>
    <CardContent>
      {watchlist.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <Star className="h-8 w-8 mx-auto mb-2" />
          <p>No schools in watchlist yet</p>
          <Button variant="link" onClick={() => navigate('/schools')}>
            Browse Schools →
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {watchlist.slice(0, 5).map((school) => (
            <div
              key={school.id}
              className="flex items-center justify-between p-2 border rounded-lg"
            >
              <div>
                <p className="font-medium">{school.name}</p>
                <p className="text-xs text-muted-foreground">{school.conference}</p>
              </div>
              <div className="flex gap-1">
                {school.recentActivity && (
                  <Badge variant="destructive" className="text-xs">
                    {school.recentActivity}
                  </Badge>
                )}
                <Button size="sm" variant="ghost" onClick={() => viewSchool(school.id)}>
                  View
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </CardContent>
  </Card>
</div>
```

---

## CONTACT COACHES FEATURE

### Quick Contact Buttons (on any coach card):

```tsx
interface ContactButtonsProps {
  coach: {
    firstName: string;
    lastName: string;
    email: string | null;
    twitter: string | null;
    phone: string | null;
    schoolName: string;
  };
  userProfile: {
    name: string;
    position: string;
    currentSchool: string;
  };
}

function CoachContactButtons({ coach, userProfile }: ContactButtonsProps) {
  const coachFullName = `${coach.firstName} ${coach.lastName}`;
  
  // Pre-fill email template
  const emailSubject = encodeURIComponent(
    `Transfer Portal Inquiry - ${userProfile.position} from ${userProfile.currentSchool}`
  );
  const emailBody = encodeURIComponent(
    `Hello Coach ${coach.lastName},\n\n` +
    `My name is ${userProfile.name} and I am a ${userProfile.position} ` +
    `currently at ${userProfile.currentSchool}. I am entering the transfer portal ` +
    `and am very interested in the program at ${coach.schoolName}.\n\n` +
    `I would love the opportunity to discuss how I can contribute to your team.\n\n` +
    `Thank you for your time,\n${userProfile.name}`
  );
  
  // Pre-fill tweet template
  const tweetText = encodeURIComponent(
    `@${coach.twitter} Hello Coach! I'm a ${userProfile.position} entering the portal ` +
    `and very interested in ${coach.schoolName}. Would love to connect! 🏈`
  );
  
  return (
    <div className="flex gap-2">
      {/* Email Button */}
      {coach.email && (
        <Button
          size="sm"
          variant="outline"
          className="text-blue-600 hover:bg-blue-50"
          onClick={() => window.open(`mailto:${coach.email}?subject=${emailSubject}&body=${emailBody}`)}
        >
          <Mail className="h-4 w-4 mr-1" />
          Email
        </Button>
      )}
      
      {/* Tweet Button */}
      {coach.twitter && (
        <Button
          size="sm"
          variant="outline"
          className="text-sky-500 hover:bg-sky-50"
          onClick={() => window.open(`https://twitter.com/intent/tweet?text=${tweetText}`)}
        >
          <Twitter className="h-4 w-4 mr-1" />
          Tweet
        </Button>
      )}
      
      {/* View Twitter Profile (for DM) */}
      {coach.twitter && (
        <Button
          size="sm"
          variant="ghost"
          className="text-gray-500"
          onClick={() => window.open(`https://twitter.com/${coach.twitter}`)}
        >
          <ExternalLink className="h-4 w-4 mr-1" />
          Profile
        </Button>
      )}
      
      {/* Phone */}
      {coach.phone && (
        <Button
          size="sm"
          variant="ghost"
          className="text-green-600"
          onClick={() => window.open(`tel:${coach.phone}`)}
        >
          <Phone className="h-4 w-4 mr-1" />
          Call
        </Button>
      )}
    </div>
  );
}
```

---

## API ROUTES NEEDED

```typescript
// Get dashboard data
app.get('/api/dashboard', async (req, res) => {
  const userPosition = req.query.position || 'QB';
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  // Get counts
  const [coachCount] = await db.select({ count: sql`COUNT(*)` }).from(coaches);
  const [schoolCount] = await db.select({ count: sql`COUNT(*)` }).from(schools);
  
  // Get coaching changes (last 7 days)
  const coachingChanges = await db.select()
    .from(intelExtractions)
    .where(
      and(
        or(
          eq(intelExtractions.extractionType, 'coach_move'),
          eq(intelExtractions.extractionType, 'hire'),
          eq(intelExtractions.extractionType, 'departure')
        ),
        eq(intelExtractions.status, 'approved'),
        gte(intelExtractions.createdAt, sevenDaysAgo)
      )
    )
    .orderBy(desc(intelExtractions.createdAt))
    .limit(10);
  
  // Get portal entries (last 7 days)
  const portalEntries = await db.select()
    .from(intelExtractions)
    .where(
      and(
        eq(intelExtractions.extractionType, 'player_transfer'),
        eq(intelExtractions.status, 'approved'),
        gte(intelExtractions.createdAt, sevenDaysAgo)
      )
    )
    .orderBy(desc(intelExtractions.createdAt))
    .limit(10);
  
  // Get position-specific opportunities (schools that lost players at user's position)
  const positionOpportunities = await db.select()
    .from(intelExtractions)
    .where(
      and(
        eq(intelExtractions.extractionType, 'player_transfer'),
        eq(intelExtractions.status, 'approved'),
        eq(intelExtractions.position, userPosition),
        gte(intelExtractions.createdAt, sevenDaysAgo)
      )
    )
    .orderBy(desc(intelExtractions.createdAt));
  
  // Calculate hot opportunities
  const hotOpportunities = calculateHotOpportunities(positionOpportunities, coachingChanges);
  
  // Get conference breakdown
  const conferenceStats = await db.select({
    conference: coaches.conference,
    count: sql`COUNT(*)`,
  })
  .from(coaches)
  .groupBy(coaches.conference)
  .orderBy(desc(sql`COUNT(*)`))
  .limit(10);
  
  // Days until portal opens (Jan 2, 2026)
  const portalOpenDate = new Date('2026-01-02');
  const daysUntilPortal = Math.ceil((portalOpenDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  
  res.json({
    success: true,
    stats: {
      totalCoaches: Number(coachCount.count),
      totalSchools: Number(schoolCount.count),
      coachingChangesCount: coachingChanges.length,
      positionOpportunitiesCount: positionOpportunities.length,
      daysUntilPortal,
    },
    coachingChanges,
    portalEntries,
    hotOpportunities,
    conferenceStats,
  });
});

// Get user watchlist
app.get('/api/watchlist', requireAuth, async (req, res) => {
  const userId = req.user.id;
  
  const watchlist = await db.select({
    school: schools,
    recentActivity: sql`(
      SELECT COUNT(*) FROM intel_extractions 
      WHERE from_school = schools.name 
      AND created_at > NOW() - INTERVAL '7 days'
    )`,
  })
  .from(userWatchlist)
  .innerJoin(schools, eq(userWatchlist.schoolId, schools.id))
  .where(eq(userWatchlist.userId, userId));
  
  res.json({ success: true, watchlist });
});

// Add to watchlist
app.post('/api/watchlist/:schoolId', requireAuth, async (req, res) => {
  const { schoolId } = req.params;
  const userId = req.user.id;
  
  await db.insert(userWatchlist).values({
    userId,
    schoolId,
    createdAt: new Date(),
  }).onConflictDoNothing();
  
  res.json({ success: true });
});

// Remove from watchlist
app.delete('/api/watchlist/:schoolId', requireAuth, async (req, res) => {
  const { schoolId } = req.params;
  const userId = req.user.id;
  
  await db.delete(userWatchlist)
    .where(
      and(
        eq(userWatchlist.userId, userId),
        eq(userWatchlist.schoolId, schoolId)
      )
    );
  
  res.json({ success: true });
});
```

---

## DATABASE ADDITIONS

Add watchlist table to schema:

```typescript
// shared/schema.ts

export const userWatchlist = pgTable('user_watchlist', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  schoolId: integer('school_id').notNull().references(() => schools.id),
  createdAt: timestamp('created_at').defaultNow(),
  notes: text('notes'),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  clerkUserId: text('clerk_user_id').notNull().unique(),
  position: text('position'),
  currentSchool: text('current_school'),
  eligibility: text('eligibility'),
  preferredDivisions: text('preferred_divisions'), // JSON array
  preferredConferences: text('preferred_conferences'), // JSON array
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
```

---

## SUMMARY OF FEATURES

| Feature | Description |
|---------|-------------|
| **Personalized Profile** | User sets position, eligibility, preferences |
| **Hot Opportunities** | Schools that lost players at YOUR position |
| **One-Click Email** | Pre-filled email template to coaches |
| **One-Click Tweet** | Pre-filled tweet mentioning coach |
| **Coaching Carousel** | Real coaching changes from Twitter intel |
| **Portal Intel Feed** | Real portal entries from Twitter intel |
| **Watchlist** | Save and track schools you're interested in |
| **Transfer Window Countdown** | Days until portal opens |
| **Conference Breakdown** | Visual market composition |

---

## GIVE TO REPLIT AI

Copy this entire prompt to rebuild the Executive Summary dashboard as a player-centric command center with real data and one-click contact features.

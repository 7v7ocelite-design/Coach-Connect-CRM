# INTEL DASHBOARD UPGRADE - Twitter API + Player Tracking

## OVERVIEW
Upgrade the Intel Dashboard to properly use the Twitter API ($200 investment) and track BOTH coaching changes AND player transfers to the portal.

---

## FEATURE 1: Monitored Accounts Manager

Add a section to view and manage Twitter accounts being monitored.

### UI Components:

```tsx
// In Admin Intel tab, add "Manage Accounts" button that opens a modal or section

<Card>
  <CardHeader>
    <CardTitle className="flex items-center justify-between">
      <span>📡 Monitored Twitter Accounts ({accounts.length})</span>
      <Button onClick={() => setShowAddAccount(true)}>
        <Plus className="h-4 w-4 mr-2" /> Add Account
      </Button>
    </CardTitle>
  </CardHeader>
  <CardContent>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Account</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Tweets Fetched</TableHead>
          <TableHead>Last Fetch</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {accounts.map(account => (
          <TableRow key={account.id}>
            <TableCell>
              <a href={`https://twitter.com/${account.username}`} target="_blank">
                @{account.username}
              </a>
            </TableCell>
            <TableCell>
              <Badge>{account.category}</Badge>
            </TableCell>
            <TableCell>{account.tweetCount}</TableCell>
            <TableCell>{formatDate(account.lastFetch)}</TableCell>
            <TableCell>
              <Badge variant={account.isActive ? 'success' : 'secondary'}>
                {account.isActive ? 'Active' : 'Paused'}
              </Badge>
            </TableCell>
            <TableCell>
              <Button variant="ghost" size="sm" onClick={() => toggleAccount(account.id)}>
                {account.isActive ? <Pause /> : <Play />}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => deleteAccount(account.id)}>
                <Trash2 className="text-red-500" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </CardContent>
</Card>
```

### Add Account Modal:

```tsx
<Dialog>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Add Twitter Account to Monitor</DialogTitle>
    </DialogHeader>
    <div className="space-y-4">
      <div>
        <Label>Twitter Username (without @)</Label>
        <Input 
          placeholder="On3Transfers" 
          value={newUsername}
          onChange={(e) => setNewUsername(e.target.value)}
        />
      </div>
      <div>
        <Label>Category</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectItem value="portal_news">Portal/Transfer News</SelectItem>
          <SelectItem value="coaching_news">Coaching News</SelectItem>
          <SelectItem value="recruiting">Recruiting</SelectItem>
          <SelectItem value="team_official">Team Official</SelectItem>
          <SelectItem value="journalist">Journalist</SelectItem>
        </Select>
      </div>
      <Button onClick={handleAddAccount}>Add Account</Button>
    </div>
  </DialogContent>
</Dialog>
```

### API Routes Needed:

```typescript
// GET /api/admin/twitter/accounts - List all monitored accounts with stats
app.get('/api/admin/twitter/accounts', requireAdmin, async (req, res) => {
  const accounts = await db.select({
    id: twitterMonitoredAccounts.id,
    username: twitterMonitoredAccounts.username,
    category: twitterMonitoredAccounts.category,
    isActive: twitterMonitoredAccounts.isActive,
    lastFetch: twitterMonitoredAccounts.lastFetchedAt,
    tweetCount: sql`(SELECT COUNT(*) FROM twitter_raw_tweets WHERE author_username = ${twitterMonitoredAccounts.username})`,
  })
  .from(twitterMonitoredAccounts)
  .orderBy(twitterMonitoredAccounts.username);
  
  res.json({ success: true, accounts });
});

// POST /api/admin/twitter/accounts - Add new account
app.post('/api/admin/twitter/accounts', requireAdmin, async (req, res) => {
  const { username, category } = req.body;
  
  // Check if already exists
  const [existing] = await db.select()
    .from(twitterMonitoredAccounts)
    .where(eq(twitterMonitoredAccounts.username, username.replace('@', '')));
  
  if (existing) {
    return res.status(400).json({ error: 'Account already monitored' });
  }
  
  const [account] = await db.insert(twitterMonitoredAccounts)
    .values({
      username: username.replace('@', ''),
      category: category || 'portal_news',
      isActive: true,
      createdAt: new Date(),
    })
    .returning();
  
  res.json({ success: true, account });
});

// DELETE /api/admin/twitter/accounts/:id
app.delete('/api/admin/twitter/accounts/:id', requireAdmin, async (req, res) => {
  await db.delete(twitterMonitoredAccounts)
    .where(eq(twitterMonitoredAccounts.id, req.params.id));
  res.json({ success: true });
});

// PATCH /api/admin/twitter/accounts/:id/toggle - Toggle active status
app.patch('/api/admin/twitter/accounts/:id/toggle', requireAdmin, async (req, res) => {
  const [account] = await db.select()
    .from(twitterMonitoredAccounts)
    .where(eq(twitterMonitoredAccounts.id, req.params.id));
  
  await db.update(twitterMonitoredAccounts)
    .set({ isActive: !account.isActive })
    .where(eq(twitterMonitoredAccounts.id, req.params.id));
  
  res.json({ success: true });
});
```

---

## FEATURE 2: Improved AI Processing for Both Coaches AND Players

Update the AI prompt to extract BOTH coaching changes AND player transfers.

### Update the AI Intel Parser:

```typescript
const EXTRACTION_PROMPT = `
You are analyzing tweets about college football. Extract information about:

1. COACHING CHANGES (coach_move, hire, departure, promotion):
   - Coach name
   - From school
   - To school  
   - Position (HC, OC, DC, etc.)

2. PLAYER TRANSFERS (player_transfer):
   - Player name
   - From school (school they're LEAVING)
   - To school (if announced, otherwise null)
   - Position (QB, WR, RB, etc.)
   - Additional context (starter, years remaining, etc.)

For each tweet, respond with JSON:
{
  "type": "coach_move" | "hire" | "departure" | "promotion" | "player_transfer" | "not_relevant",
  "confidence": 0.0-1.0,
  "personName": "Full Name",
  "personType": "coach" | "player",
  "fromSchool": "School Name or null",
  "toSchool": "School Name or null", 
  "position": "Position abbreviation",
  "context": "Any additional relevant info"
}

Examples:
- "Tyler Van Dyke has entered the transfer portal" → player_transfer, fromSchool: "Miami", toSchool: null
- "BREAKING: Tyler Van Dyke commits to Iowa" → player_transfer, fromSchool: "Miami", toSchool: "Iowa"
- "Lane Kiffin to Florida State" → coach_move, position: "HC"

Only extract if there's clear, specific information. Return "not_relevant" for general discussion.
`;
```

---

## FEATURE 3: Portal Tracker Dashboard

Add a new view showing player portal activity by school.

### Portal Activity Summary:

```tsx
<Card>
  <CardHeader>
    <CardTitle>🏈 Transfer Portal Activity</CardTitle>
    <CardDescription>Players entering the portal by school</CardDescription>
  </CardHeader>
  <CardContent>
    {/* Schools Losing Most Players */}
    <div className="mb-6">
      <h3 className="font-bold mb-2">Schools Losing Most Players (Last 7 Days)</h3>
      <div className="space-y-2">
        {portalStats.map(school => (
          <div key={school.name} className="flex items-center justify-between p-2 bg-muted rounded">
            <span className="font-medium">{school.name}</span>
            <div className="flex items-center gap-2">
              <Badge variant="destructive">{school.playersLost} players</Badge>
              <Button size="sm" variant="outline" onClick={() => viewSchoolDetails(school.name)}>
                View
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
    
    {/* Recent Portal Entries */}
    <div>
      <h3 className="font-bold mb-2">Recent Portal Entries</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Player</TableHead>
            <TableHead>Position</TableHead>
            <TableHead>From</TableHead>
            <TableHead>To</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {recentTransfers.map(transfer => (
            <TableRow key={transfer.id}>
              <TableCell className="font-medium">{transfer.playerName}</TableCell>
              <TableCell><Badge>{transfer.position}</Badge></TableCell>
              <TableCell>{transfer.fromSchool}</TableCell>
              <TableCell>{transfer.toSchool || '—'}</TableCell>
              <TableCell>{formatDate(transfer.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  </CardContent>
</Card>
```

### Add Portal Stats API:

```typescript
// GET /api/portal/stats - Get portal activity summary
app.get('/api/portal/stats', async (req, res) => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  // Get schools losing most players
  const schoolStats = await db.select({
    school: intelExtractions.fromSchool,
    count: sql`COUNT(*)`,
  })
  .from(intelExtractions)
  .where(
    and(
      eq(intelExtractions.extractionType, 'player_transfer'),
      eq(intelExtractions.status, 'approved'),
      gte(intelExtractions.createdAt, sevenDaysAgo),
      isNotNull(intelExtractions.fromSchool)
    )
  )
  .groupBy(intelExtractions.fromSchool)
  .orderBy(desc(sql`COUNT(*)`))
  .limit(10);
  
  // Get recent transfers
  const recentTransfers = await db.select()
    .from(intelExtractions)
    .where(
      and(
        eq(intelExtractions.extractionType, 'player_transfer'),
        eq(intelExtractions.status, 'approved')
      )
    )
    .orderBy(desc(intelExtractions.createdAt))
    .limit(20);
  
  res.json({ 
    success: true, 
    schoolStats,
    recentTransfers,
  });
});
```

---

## FEATURE 4: Database Stats in Intel Dashboard

Show real counts from your database.

```tsx
// Stats row at top of Intel Dashboard
<div className="grid grid-cols-4 gap-4 mb-6">
  <Card>
    <CardContent className="p-4">
      <div className="text-3xl font-bold text-blue-600">{stats.totalCoaches}</div>
      <div className="text-sm text-muted-foreground">Total Coaches</div>
    </CardContent>
  </Card>
  
  <Card>
    <CardContent className="p-4">
      <div className="text-3xl font-bold text-green-600">{stats.totalSchools}</div>
      <div className="text-sm text-muted-foreground">Total Schools</div>
    </CardContent>
  </Card>
  
  <Card>
    <CardContent className="p-4">
      <div className="text-3xl font-bold text-orange-600">{stats.coachesThisWeek}</div>
      <div className="text-sm text-muted-foreground">Coaches Added (7 days)</div>
    </CardContent>
  </Card>
  
  <Card>
    <CardContent className="p-4">
      <div className="text-3xl font-bold text-purple-600">{stats.portalEntries}</div>
      <div className="text-sm text-muted-foreground">Portal Entries (7 days)</div>
    </CardContent>
  </Card>
</div>
```

### Stats API:

```typescript
app.get('/api/admin/stats', requireAdmin, async (req, res) => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  const [coachCount] = await db.select({ count: sql`COUNT(*)` }).from(coaches);
  const [schoolCount] = await db.select({ count: sql`COUNT(*)` }).from(schools);
  const [weekCoaches] = await db.select({ count: sql`COUNT(*)` })
    .from(coaches)
    .where(gte(coaches.createdAt, sevenDaysAgo));
  const [portalCount] = await db.select({ count: sql`COUNT(*)` })
    .from(intelExtractions)
    .where(
      and(
        eq(intelExtractions.extractionType, 'player_transfer'),
        gte(intelExtractions.createdAt, sevenDaysAgo)
      )
    );
  
  res.json({
    success: true,
    stats: {
      totalCoaches: Number(coachCount.count),
      totalSchools: Number(schoolCount.count),
      coachesThisWeek: Number(weekCoaches.count),
      portalEntries: Number(portalCount.count),
    }
  });
});
```

---

## FEATURE 5: Recommended Twitter Accounts to Monitor

Here are good accounts for coaching AND portal news:

### Portal/Transfer News:
- @On3Transfers - Transfer portal news
- @RivalsPortal - Portal tracker
- @247SportsPortal - Transfer updates
- @TransferPortal_ - Portal aggregator
- @ncikiern - Nicole Auerbach (The Athletic)

### Coaching News:
- @Brett_McMurphy - Coaching changes
- @PeteThamel - ESPN coaching insider
- @BruceFeldmanCFB - Fox Sports
- @MattZenitz - On3 coaching reporter
- @RedditCFB - Aggregated news

### Conference Specific:
- @SEC - SEC official
- @BigTenNetwork - Big Ten
- @espaborern - ACC reporter
- @Big12Conference - Big 12

---

## SUMMARY OF CHANGES:

1. ✅ Add "Manage Accounts" section to view/add/remove monitored Twitter accounts
2. ✅ Update AI parsing to handle BOTH coach moves AND player transfers
3. ✅ Add Portal Tracker showing schools losing players
4. ✅ Show real database stats (total coaches, schools, weekly additions)
5. ✅ Improve confidence scoring and data quality
6. ✅ Add recommended accounts list

Give this to Replit AI to implement these features.

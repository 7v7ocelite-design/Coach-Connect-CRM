# Twitter API Integration Checklist

## Files to Add/Update

### 1. Components (client/src/components/)
- [ ] `TwitterFeed.tsx` - Real-time Twitter feed component
- [ ] `CoachingCarousel.tsx` - Live coaching changes carousel

### 2. Pages (client/src/pages/)
- [ ] Update your news page to use the new components

### 3. Routes (server/routes.ts)
Add these imports at the top:
```typescript
import { inArray, gte, sql } from 'drizzle-orm';
import { 
  twitterRawTweets, 
  twitterMonitoredAccounts, 
  intelExtractions, 
  coachingNews 
} from '@shared/schema';
```

Add these routes:
- [ ] `GET /api/twitter/feed` - Public Twitter feed
- [ ] `GET /api/coaching-carousel` - Coaching changes data
- [ ] `GET /api/portal-stats` - Stats for the header
- [ ] `POST /api/twitter/refresh` - Manual refresh trigger

## Environment Variables Required
Make sure these are set in your .env or Replit Secrets:
- `TWITTER_BEARER_TOKEN` - Your Twitter API Bearer Token
- `ANTHROPIC_API_KEY` - For AI processing (you already have this)

## Testing Checklist

1. **Verify Twitter API works:**
   ```
   Go to Admin → Intel tab → Click "Fetch Tweets"
   Should see: "Fetched X new tweets from Y accounts"
   ```

2. **Verify tweets are stored:**
   ```
   Check your database: SELECT * FROM twitter_raw_tweets LIMIT 10;
   Should see tweets with content and author usernames
   ```

3. **Verify public feed works:**
   ```
   Visit your Live Portal News page
   Twitter feeds should show actual tweets instead of "Loading..."
   ```

4. **Verify AI processing:**
   ```
   Admin → Intel → Click "Process with AI"
   Should extract coaching intel from tweets
   ```

5. **Verify Coaching Carousel:**
   ```
   Bottom of news page should show live coaching changes
   ```

## Monitored Twitter Accounts

These accounts should be in your `twitter_monitored_accounts` table:

### FBS Accounts
- @On3Transfers
- @RivalsPortal  
- @TomVH
- @MattZenitz
- @Bruce_Feldman
- @PeteThamel
- @Brett_McMurphy
- @CFaborsky

### FCS Accounts
- @FCS_Football
- @FCSNationRadio
- @Craig_Haley

### D2/D3 Accounts
- @D2Football
- @D3football
- @NCAA_D2FB

## Add Accounts via Admin

If accounts are missing, add them:
```
Admin → Intel tab → Add Account → Enter username (without @)
```

Or via API:
```bash
curl -X POST your-site.com/api/twitter/accounts \
  -H "Content-Type: application/json" \
  -d '{"username": "On3Transfers"}'
```

## Troubleshooting

### "Loading..." won't go away
1. Check browser console for errors
2. Verify `/api/twitter/feed` returns data
3. Make sure you've fetched tweets from Admin first

### No tweets fetched
1. Verify `TWITTER_BEARER_TOKEN` is set
2. Check Admin → Intel → "Fetch Tweets" for errors
3. Look at server logs for Twitter API errors

### AI not extracting intel
1. Verify `ANTHROPIC_API_KEY` is set
2. Click "Process with AI" in Admin → Intel
3. Check that tweets contain coaching-related content

### Carousel empty
1. Approve some intel extractions first (Admin → Intel → Approve)
2. Or publish some news articles (Admin → News)

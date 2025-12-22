# COACH CONNECT CRM - Complete Platform Capabilities

## 🏈 OVERVIEW

Coach Connect is an AI-powered college football coaching intelligence platform that helps recruiters, agents, and sports professionals track coaching staff across NCAA programs. The platform combines real-time Twitter monitoring, AI-powered news extraction, and comprehensive database management.

---

## 📊 CORE DATABASE

### Coaches Database
- **1,386+ coaches** across NCAA programs
- Fields: Name, school, position, email, phone, cell, Twitter handle
- Search and filter by school, position, conference, division
- Full CRUD operations via admin tools

### Schools Database
- FBS, FCS, D2, D3 programs
- Conference and division classification
- Green Book integration IDs
- Last synced timestamps

### Saved Coaches (User Feature)
- Users can save coaches to their personal list
- Tracks relationship: userId → coachId
- Powers notification system when saved coaches move

---

## 🔄 COACHING CAROUSEL SYSTEM

### Movement Tracking
Automatically tracks all coaching changes:
- **Transfers** - Coach moves from School A to School B
- **Promotions** - Position change within same school
- **Departures** - Coach leaves (destination unknown)
- **Hires** - New coaching hire

### Movement Records Include:
- Coach name and ID
- From school → To school
- From position → To position
- Movement date
- Source (manual, greenbook, twitter_intel)
- Notes

### User-Facing Widget
- "Coaching Carousel" widget on user dashboard
- Shows 8 most recent movements
- Color-coded badges by type
- Auto-refreshes every 60 seconds
- Relative timestamps ("2 hours ago")

---

## 🔔 NOTIFICATION SYSTEM

### User Notifications
- Bell icon in header with unread count badge
- Polls for updates every 30 seconds
- Click to open notification dropdown

### Notification Types:
- **coach_movement** - When a saved coach moves
- Auto-generated when admin approves movements
- Includes coach name, from/to schools

### Features:
- Mark individual as read
- Mark all as read
- Links to related coach profile
- Unread highlight styling

---

## 🐦 TWITTER INTEL SYSTEM

### Monitored Accounts (21 Total)

| Category | Accounts |
|----------|----------|
| **Portal News** | @247SportsPortal, @On3sports, @TransferPortal, @CollegeFBPortal, @_LiveCFBPortal, @ThePortalReport, @CFBTransfers, @BigGameBoomer, @HEROSportsNews |
| **Insiders** | @PeteThamel, @mzenitz, @max_olson, @chris_hummer, @cooperpetagna |
| **Recruiting** | @SWiltfong_, @TomLoy247, @BIPsList |
| **FCS Specific** | @FcsPortal, @SamHerderFCS, @HEROSports_FCS |
| **D2 Specific** | @D2Football |

### Twitter Service Features:
- Fetches tweets via Twitter API v2
- Bearer token authentication
- Tracks last_tweet_id to avoid duplicates
- Rate limiting (1 second between accounts)
- Stores raw tweets in database

### Data Captured:
- Tweet ID, content, URL
- Author username
- Posted timestamp
- Processing status

---

## 🤖 AI INTEL PARSER (Claude Integration)

### How It Works:
1. Fetches unprocessed tweets from database
2. Sends each tweet to Claude API for analysis
3. Claude extracts structured data
4. Stores extractions for admin review

### Extraction Types:
- `coach_move` - Coach changing schools
- `player_transfer` - Player entering portal
- `hire` - New coaching hire announced
- `departure` - Coach leaving program
- `promotion` - Position change at same school
- `not_relevant` - Not coaching/transfer news

### Extracted Fields:
- Coach/Player name
- From school
- To school
- Position
- Confidence score (0-100%)
- Summary

### AI Prompt Engineering:
- Specialized system prompt for college football
- Extracts full school names
- Uses standard position abbreviations (HC, OC, DC, etc.)
- JSON-structured responses

---

## ⏰ BACKGROUND SCHEDULER

### Auto-Fetch System:
- Runs every 15 minutes when enabled
- Fetches tweets from all 21 monitored accounts
- Processes with AI automatically
- Queues relevant intel for admin review

### Scheduler Controls:
- Start/Stop toggle in admin dashboard
- "Run Now" for manual trigger
- Status display (running/stopped)
- Last run and next run timestamps

---

## 👨‍💼 ADMIN WORKSTATION

### Tabs/Sections:

#### 1. Coach Updates Tab
- Search coaches by name
- Select coach to view/edit
- **Transfer Modal**: Move coach to new school
- **Quick Edit Modal**: Update school, position, contact info
- **Departure Modal**: Mark coach as departed
- Recent movements list
- All changes auto-notify affected users

#### 2. Intel Dashboard Tab
- Scheduler status and controls
- Stats: Pending count, accounts monitored, unprocessed tweets
- **Fetch Tweets** button - Pull from Twitter
- **Process with AI** button - Run Claude analysis
- Pending intel cards with:
  - Type badge (color-coded)
  - Coach/player name
  - School movement (From → To)
  - Position and confidence score
  - Approve/Reject/Edit buttons
- Edit modal for corrections before approval
- Auto-refresh every 30 seconds

#### 3. Coach Importer (Green Book Integration)
- **Copy-Paste Parser**: Paste raw Green Book text
- **CSV Import**: Upload spreadsheet with column mapping
- Two-step process:
  1. Import to staging (staffContacts)
  2. Sync to production (coaches)
- Detects new vs. existing coaches
- Preserves savedCoaches relationships

---

## 📥 DATA IMPORT SYSTEM

### Green Book Text Parser
- Parses concatenated text from Green Book website
- Detects email patterns as field boundaries
- Extracts: title, name, assignments, email, phone, cell, twitter
- Handles messy formatting

### CSV Import
- Flexible column mapping
- Handles variations: "Full Name" vs "Name", "Position" vs "Title"
- Validates required fields
- Email format validation
- Returns valid/invalid arrays for review

### Sync Logic
- Matches existing coaches by:
  1. Email (primary)
  2. firstName + lastName + schoolName (fallback)
- Updates existing records (preserves IDs)
- Inserts new coaches
- Never deletes (only add/update)
- Detects movements during sync

---

## 🗄️ DATABASE SCHEMA

### Core Tables:
| Table | Purpose |
|-------|---------|
| `users` | User accounts and authentication |
| `coaches` | Main coach records |
| `schools` | School/program information |
| `saved_coaches` | User's saved coach list |
| `staff_contacts` | Import staging table |

### Movement & Notifications:
| Table | Purpose |
|-------|---------|
| `coach_movements` | Coaching carousel history |
| `user_notifications` | User alert queue |

### Twitter Intel:
| Table | Purpose |
|-------|---------|
| `twitter_monitored_accounts` | Accounts to follow |
| `twitter_raw_tweets` | Fetched tweet storage |
| `intel_extractions` | AI-parsed intel |

---

## 🔌 API ENDPOINTS

### Public Endpoints:
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/coaches/search` | GET | Search coaches with filters |
| `/api/coaches/:id` | GET | Get single coach |
| `/api/coaching-movements` | GET | Recent carousel activity |
| `/api/notifications` | GET | User's notifications |
| `/api/notifications/unread-count` | GET | Badge count |

### Admin Endpoints:
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/admin/record-movement` | POST | Record coach transfer |
| `/api/admin/mark-departure` | POST | Mark coach departed |
| `/api/admin/quick-update-coach` | POST | Update coach info |
| `/api/admin/parse-greenbook-text` | POST | Parse import text |
| `/api/admin/import-csv` | POST | Import CSV file |
| `/api/admin/commit-staff-contacts` | POST | Save to staging |
| `/api/admin/sync-staff-to-coaches` | POST | Sync to production |

### Twitter Intel Endpoints:
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/twitter/status` | GET | Check API config |
| `/api/twitter/accounts` | GET | List monitored accounts |
| `/api/twitter/accounts` | POST | Add new account |
| `/api/twitter/fetch` | POST | Fetch tweets |
| `/api/intel/process` | POST | Run AI processing |
| `/api/intel/pending` | GET | Get pending intel |
| `/api/intel/:id/approve` | POST | Approve extraction |
| `/api/intel/:id/reject` | POST | Reject extraction |
| `/api/intel/scheduler/status` | GET | Scheduler status |
| `/api/intel/scheduler/start` | POST | Start auto-mode |
| `/api/intel/scheduler/stop` | POST | Stop auto-mode |
| `/api/intel/scheduler/run-now` | POST | Manual cycle |

---

## 💳 INTEGRATIONS

### Supabase (Database)
- PostgreSQL database hosting
- Real-time capabilities
- Row-level security ready

### Twitter API v2
- Basic tier ($100/month)
- 10,000 tweet reads/month
- Bearer token authentication

### Anthropic Claude API
- AI-powered tweet analysis
- Structured data extraction
- Confidence scoring

### Stripe (Payments)
- Subscription management
- Multiple price tiers (Plus, Pro)
- Webhook integration

---

## 👥 USER FEATURES

### For Regular Users:
- Browse/search 1,386+ coaches
- Filter by school, position, conference, division
- Save coaches to personal list
- View coach contact information
- See coaching carousel (recent moves)
- Get notified when saved coaches move
- Notification bell with unread count

### For Admin Users:
- All user features plus:
- Full coach CRUD operations
- Import coaches from Green Book
- CSV bulk import
- Record coach movements manually
- Intel Dashboard for AI review
- Start/stop Twitter monitoring
- Approve/reject AI extractions

---

## 🔒 SECURITY

### Authentication:
- Session-based authentication
- Admin role verification
- Protected API routes with `requireAdmin` middleware

### Environment Variables:
- `DATABASE_URL` - Supabase connection
- `ANTHROPIC_API_KEY` - Claude AI
- `TWITTER_BEARER_TOKEN` - Twitter API
- `STRIPE_SECRET_KEY` - Payments
- `SESSION_SECRET` - Auth sessions

---

## 📱 USER INTERFACE

### Pages:
- **Dashboard** - Overview with widgets
- **Coach Database** - Search and browse coaches
- **Saved Coaches** - Personal coach list
- **Admin** - Management workstation (admin only)

### Components:
- CoachingChangesWidget - Carousel feed
- NotificationBell - Alert dropdown
- CoachMovementManager - Admin tool
- IntelDashboard - AI review interface
- CoachImporter - Data import tool

---

## 📈 METRICS & STATS

### Current Data:
- 1,386+ coaches in database
- 21 Twitter accounts monitored
- 15-minute auto-refresh cycle

### Processing Capacity:
- ~10,000 tweets/month (Twitter limit)
- ~20 tweets processed per AI cycle
- Real-time approval workflow

---

## 🚀 COMPETITIVE ADVANTAGES

| Feature | Competitors | Coach Connect |
|---------|-------------|---------------|
| Update Speed | Hours/Days | Minutes |
| Data Sources | Manual | 21 Live Twitter Feeds |
| Processing | Human | AI + Human Review |
| User Alerts | None | Instant Notifications |
| Coverage | Limited | 24/7 Automated |

---

## 💰 ESTIMATED MONTHLY COSTS

| Service | Cost |
|---------|------|
| Twitter API Basic | $100 |
| Claude API | $10-20 |
| Supabase | Free tier / $25+ |
| Replit | Varies |
| **Total** | **~$135-150/month** |

---

## 🔮 FUTURE ENHANCEMENT OPTIONS

| Feature | Description |
|---------|-------------|
| Auto-approve high confidence | Skip review for 95%+ confidence |
| Player transfer tracking | Expand beyond coaches |
| Email digests | Daily/weekly summaries |
| Custom watchlists | User-defined alerts |
| Coach career timelines | Historical movement visualization |
| Prediction engine | AI-powered movement predictions |
| Mobile app | Native iOS/Android |

---

*Last Updated: December 2024*
*Coach Connect CRM - The Future of College Football Intelligence*

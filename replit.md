# CFB Pipeline - The Recruiting Marketplace

## Overview

CFB Pipeline is a full-stack web application serving as a CRM and intelligence hub for college football recruiting. It provides a coach database, transfer portal intel, roster opportunity tracking, and admin tools for data management. The platform uses a "Clean Opulence" design aesthetic with white backgrounds and gold accents, targeting high school and college football players seeking roster spots.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state caching and synchronization
- **Styling**: Tailwind CSS v4 with custom CSS variables for theming
- **UI Components**: Shadcn/ui component library (Radix UI primitives)
- **Animations**: Framer Motion for parallax scrolling and transitions
- **Charts**: Recharts for data visualization on the dashboard
- **Typography**: Bebas Neue (headings) and Outfit (body text)

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ESM modules
- **API Design**: RESTful JSON API endpoints under `/api/*`
- **File Uploads**: Multer for handling CSV/Excel file imports
- **Build System**: Vite for frontend, esbuild for server bundling

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Migrations**: Drizzle Kit with `db:push` command for schema synchronization

### Key Data Models
- **Coaches**: Contact information, school, division, conference, priority status. Extended with GM fields (isGM, gmPriority, gmVerified, gmNotes, featuredContact)
- **Coaching Changes**: Track portal windows and coaching transitions
- **Roster Opportunities**: Position openings at schools
- **GM Discovery**: Pending GM discoveries from Twitter crawler with confidence scores

### GM Discovery System
The GM Discovery System identifies and tracks General Managers and Directors of Player Personnel as key recruiting contacts:
- **GM Identifier Service**: Scans existing coaches for GM-related titles
- **GM Twitter Crawler**: Uses Twitter API + Claude AI to find new GMs
- **Priority System**: 1=Primary GM, 2=Operations, 3=Recruiting
- **Featured GMs**: Priority 1 GMs are shown on the dashboard
- **Admin Dashboard**: Review and approve pending discoveries in the GMs tab

### Knowledge Base System
The Knowledge Base provides AI-powered research document management:
- **Document Storage**: Admins upload research documents (articles, reports, guides)
- **AI Topic Extraction**: Claude AI automatically extracts 5-10 key topics from each document
- **Intelligent Context Retrieval**: AI queries find up to 3 most relevant documents (8000 char limit)
- **Research-Backed Answers**: AI responses include confidence scores (0.85 with context, 0.65 without)
- **Source Citations**: Answers reference which documents were used
- **Usage Tracking**: Documents track timesReferenced and lastReferencedAt
- **Admin Routes**: All /api/knowledge/* routes require admin authentication
- **Public AI Access**: /api/ai/ask, /api/ai/portal-advice, /api/ai/school-fit are public

### Coach Movement Detection System
Automated system to detect and track coach job changes:
- **Twitter Bio Monitoring**: Weekly scans of coach Twitter bios for school name changes
- **Twitter Tweet Analysis**: Detects movement-related keywords (e.g., "excited to join", "new role")
- **Google News Search**: Daily searches for "[Coach Name] football hired" and coaching changes
- **AI Analysis**: Claude AI extracts new school/position with confidence scores
- **Pending Updates**: Creates pending_coach_updates records for admin review
- **Admin Review Flow**: Approve (updates coach record) or Dismiss pending movements
- **Profile Status Indicators**: 🟢 Verified, 🟡 Unverified, 🔴 Movement Detected
- **Database Table**: pending_coach_updates (coachId, detectedSchool, detectedPosition, source, confidenceScore, status)
- **Routes**: GET/POST /api/admin/pending-coach-updates, POST /api/admin/scan-coach-movements, POST /api/admin/coaches/:id/verify
- **Components**: CoachMovementsAdmin.tsx, server/services/coachMovementDetection.ts

### Coach Action Center (CRM)
The Coach Action Center provides full relationship tracking for coach outreach:
- **Action Types**: Email, Tweet, Text, Note, Star (all logged with timestamps)
- **Database Tables**: coach_interactions (action history), starred_coaches (priority contacts), coach_tasks (reminders)
- **Timeline View**: Chronological history of all interactions per coach
- **Stats Display**: Shows total interactions and last contact date on coach cards
- **Star Priority**: Mark important coaches as priority contacts with gold star
- **Quick Edit Modal**: Edit coach info (Twitter, Email, Phone, Position, School, Notes) + set reminders
- **Reminder System**: Preset options (Tomorrow, 3 days, Next week) or custom date with task text
- **Routes**: GET/POST /api/coach-interactions, GET/POST/DELETE /api/starred-coaches, CRUD /api/coach-tasks
- **Admin Tasks Tab**: View all user tasks with overdue highlighting, completion toggle, delete
- **Components**: CoachActionCenter.tsx, CoachInteractionTimeline.tsx, QuickEditCoachModal.tsx, CoachTasksAdmin.tsx

### Opportunity Matching System
AI-powered matching connects athletes with schools that need their position:
- **School Position Needs**: Tracks which positions each school needs to fill (from admin imports or manual entry)
- **Athlete Profiles**: Extended user profiles with athletic stats (40 time, vertical, bench, shuttle, height, eligibility years, film link)
- **5-Component Fit Score**: 
  - 35% Position Need Match (critical/high/medium urgency)
  - 25% Level Fit (FBS/FCS/D2/D3/NAIA alignment)
  - 15% Academic Fit (GPA vs min requirements)
  - 15% Geographic Preference (state/region matching)
  - 10% Athletic Stats (compared to preferred requirements)
- **Match Management**: Athletes can mark matches as viewed/contacted/dismissed
- **Security**: Ownership verification on all match updates to prevent unauthorized access
- **Routes**: GET /api/my-matches, PATCH /api/my-matches/:id, POST /api/my-matches/generate

### Project Structure
```
├── client/src/          # React frontend
│   ├── pages/           # Route components (Dashboard, CoachDatabase, Intel, Admin)
│   ├── components/ui/   # Shadcn UI components
│   └── lib/             # Utilities and React Query client
├── server/              # Express backend
│   ├── routes.ts        # API endpoint definitions
│   ├── storage.ts       # Database operations
│   └── index.ts         # Server entry point
├── shared/              # Shared types and schema
│   └── schema.ts        # Drizzle table definitions
└── migrations/          # Database migration files
```

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via `DATABASE_URL` environment variable
- **Drizzle ORM**: Database client with type-safe queries

### Frontend Libraries
- **@tanstack/react-query**: Server state management
- **framer-motion**: Animation library for parallax effects
- **recharts**: Charting library for dashboard visualizations
- **vaul**: Drawer component for mobile interfaces

### Data Processing
- **csv-parse**: Parse CSV file uploads
- **xlsx**: Parse Excel file uploads for bulk coach imports

### Development Tools
- **Vite**: Frontend dev server with HMR
- **tsx**: TypeScript execution for development
- **drizzle-kit**: Database schema management

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string (required)
- Optional API keys mentioned in attached assets for future integrations (Anthropic, Green Book sync)
# REPLIT PROMPT: EA SPORTS-STYLE COACH DATABASE UI

## DESIGN INSPIRATION

Transform the coach database into an interactive, premium experience inspired by EA Sports NCAA Football recruiting interface. Make it feel like a video game - engaging, visual, satisfying to use.

**Reference:** See attached Figma screenshot showing player cards with ratings, star systems, interest levels, and dark theme with accent colors.

---

## VISUAL DESIGN SYSTEM

### Color Palette (Dark Theme - EA Sports Style)
```css
:root {
  /* Backgrounds */
  --bg-primary: #0F1419;         /* Main background - near black */
  --bg-secondary: #1A1F26;       /* Card backgrounds */
  --bg-tertiary: #242B33;        /* Elevated elements */
  --bg-hover: #2D353F;           /* Hover states */
  
  /* Accent Colors */
  --gold-primary: #D4A843;       /* Primary accent - CFB Portal brand */
  --gold-light: #F5D77A;         /* Highlights */
  --green-accent: #22C55E;       /* Success, available */
  --blue-accent: #3B82F6;        /* Info, links */
  --purple-accent: #8B5CF6;      /* D2 badge */
  --teal-accent: #14B8A6;        /* D3 badge */
  
  /* Status Colors */
  --status-high: #22C55E;        /* Green - has contact info */
  --status-medium: #F59E0B;      /* Amber - partial info */
  --status-low: #6B7280;         /* Gray - missing info */
  
  /* Text */
  --text-primary: #FFFFFF;
  --text-secondary: #9CA3AF;
  --text-muted: #6B7280;
  
  /* Borders */
  --border-default: #2D353F;
  --border-highlight: #D4A843;
}
```

### Typography
```css
/* Headlines - Bold, impactful */
.heading-display {
  font-family: 'Inter', system-ui, sans-serif;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* Card titles */
.heading-card {
  font-family: 'Inter', system-ui, sans-serif;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

/* Body text */
.text-body {
  font-family: 'Inter', system-ui, sans-serif;
  font-weight: 400;
}
```

---

## LAYOUT: COACH DATABASE PAGE

```tsx
export default function CoachDatabase() {
  return (
    <div className="min-h-screen bg-[#0F1419] text-white">
      {/* Header Bar */}
      <header className="bg-[#1A1F26] border-b border-[#2D353F] px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold uppercase tracking-wide">
              Coach Database
            </h1>
            <p className="text-gray-400 text-sm">
              Access premium contact information for FBS/FCS/D2/D3 Staff
            </p>
          </div>
          
          {/* Stats Pills - Like EA Sports top bar */}
          <div className="flex gap-4">
            <StatPill 
              icon={<Eye />}
              label="Viewed"
              value={userStats.viewed}
              color="blue"
            />
            <StatPill 
              icon={<Heart />}
              label="Saved"
              value={`${userStats.saved}/${tierLimit}`}
              color="coral"
            />
            <StatPill 
              icon={<Mail />}
              label="Contacted"
              value={userStats.contacted}
              color="green"
            />
          </div>
        </div>
      </header>

      {/* Filter Bar - Sleek, game-like */}
      <div className="bg-[#1A1F26] px-6 py-4 border-b border-[#2D353F]">
        <div className="flex items-center gap-4 flex-wrap">
          {/* Toggle Filter */}
          <FilterToggle 
            active={filters.gmsOnly}
            onChange={() => toggleFilter('gmsOnly')}
            label="GMs & Directors Only"
            accentColor="green"
          />
          
          {/* Dropdowns */}
          <FilterDropdown 
            value={filters.division}
            options={['All Divisions', 'FBS Power 4', 'FBS Group 5', 'FCS', 'D2', 'D3', 'NAIA', 'JUCO']}
            onChange={(v) => setFilter('division', v)}
          />
          <FilterDropdown 
            value={filters.state}
            options={['All States', ...states]}
            onChange={(v) => setFilter('state', v)}
          />
          <FilterDropdown 
            value={filters.conference}
            options={['All Conferences', ...conferences]}
            onChange={(v) => setFilter('conference', v)}
          />
          <FilterDropdown 
            value={filters.position}
            options={['All Positions', 'Head Coach', 'Coordinator', 'Position Coach', 'GM/Director', 'Recruiting']}
            onChange={(v) => setFilter('position', v)}
          />
        </div>
        
        {/* Smart Search */}
        <div className="mt-4">
          <SearchInput 
            placeholder="Smart search: Try 'D2', 'California', 'Head Coach', 'Smith Texas'..."
            value={search}
            onChange={setSearch}
            className="bg-[#242B33] border-[#2D353F]"
          />
        </div>
      </div>

      {/* Results Count */}
      <div className="px-6 py-3 text-sm text-gray-400">
        Showing <span className="text-white font-semibold">{total.toLocaleString()}</span> coaches
      </div>

      {/* Coach Cards Grid */}
      <div className="px-6 pb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {coaches.map(coach => (
            <CoachCard key={coach.id} coach={coach} />
          ))}
        </div>
        
        {/* Load More */}
        <div className="mt-6 text-center">
          <Button 
            variant="outline" 
            className="border-[#2D353F] hover:bg-[#242B33] px-8"
          >
            Load More Coaches
          </Button>
        </div>
      </div>
    </div>
  );
}
```

---

## COMPONENT: STAT PILL (Top Bar Stats)

```tsx
function StatPill({ icon, label, value, color }) {
  const colors = {
    blue: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    coral: 'bg-red-500/20 text-red-400 border-red-500/30',
    green: 'bg-green-500/20 text-green-400 border-green-500/30',
    gold: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  };
  
  return (
    <div className={`flex items-center gap-2 px-4 py-2 rounded-full border ${colors[color]}`}>
      {icon}
      <span className="text-xs uppercase tracking-wide">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}
```

---

## COMPONENT: COACH CARD (EA Sports Style)

```tsx
function CoachCard({ coach, onSave, isSaved }) {
  const contactScore = calculateContactScore(coach); // Based on available contact info
  
  return (
    <div className="bg-[#1A1F26] rounded-xl border border-[#2D353F] overflow-hidden hover:border-[#D4A843] transition-all group">
      {/* Card Header */}
      <div className="p-4 pb-3">
        <div className="flex justify-between items-start">
          <div className="flex-1">
            {/* Coach Name - Bold, uppercase like EA Sports */}
            <h3 className="font-extrabold text-lg uppercase tracking-wide text-white group-hover:text-[#D4A843] transition-colors">
              {coach.firstName} {coach.lastName}
            </h3>
            
            {/* School + Badges Row */}
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-[#D4A843] font-medium text-sm hover:underline cursor-pointer">
                {coach.schoolName}
              </span>
              {coach.mascot && (
                <span className="text-gray-500 text-sm">({coach.mascot})</span>
              )}
              <DivisionBadge division={coach.division} />
              <ConferenceBadge conference={coach.conference} />
            </div>
            
            {/* Position */}
            <p className="text-gray-400 text-sm mt-2">{coach.positionTitle}</p>
          </div>
          
          {/* Save Button */}
          <button 
            onClick={onSave}
            className={`p-2 rounded-lg transition-all ${
              isSaved 
                ? 'bg-red-500/20 text-red-400' 
                : 'bg-[#242B33] text-gray-400 hover:text-white'
            }`}
          >
            <Heart className={`h-5 w-5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>
      
      {/* Contact Info Score Bar - Gamified element using REAL data */}
      <div className="px-4 pb-3">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-gray-500 uppercase tracking-wide">Contact Info</span>
          <span className={`font-bold ${getScoreColor(contactScore)}`}>
            {contactScore}%
          </span>
        </div>
        <div className="h-2 bg-[#242B33] rounded-full overflow-hidden">
          <div 
            className={`h-full rounded-full transition-all ${getScoreBarColor(contactScore)}`}
            style={{ width: `${contactScore}%` }}
          />
        </div>
      </div>
      
      {/* Contact Actions Row */}
      <div className="px-4 pb-4">
        <div className="flex items-center gap-2">
          {/* Email Button */}
          <ContactButton 
            type="email"
            available={!!coach.email}
            value={coach.email}
            icon={<Mail className="h-4 w-4" />}
          />
          
          {/* Phone Button */}
          <ContactButton 
            type="phone"
            available={!!coach.phone}
            value={coach.phone}
            icon={<Phone className="h-4 w-4" />}
          />
          
          {/* Twitter Button */}
          <ContactButton 
            type="twitter"
            available={!!coach.twitter}
            value={coach.twitter}
            icon={<Twitter className="h-4 w-4" />}
          />
          
          {/* Spacer */}
          <div className="flex-1" />
          
          {/* Action Buttons */}
          <button className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-white transition-colors">
            <BarChart2 className="h-4 w-4" />
          </button>
          <button className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-white transition-colors">
            <Edit className="h-4 w-4" />
          </button>
          <button className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-red-400 transition-colors">
            <Trash2 className="h-4 w-4" />
          </button>
          
          {/* Expand Arrow */}
          <button className="p-2 rounded-lg bg-[#242B33] text-gray-400 hover:text-white transition-colors">
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Contact score based on REAL data availability
function calculateContactScore(coach) {
  let score = 0;
  if (coach.email) score += 40;
  if (coach.phone) score += 30;
  if (coach.twitter) score += 30;
  return score;
}

function getScoreColor(score) {
  if (score >= 70) return 'text-green-400';
  if (score >= 40) return 'text-amber-400';
  return 'text-gray-400';
}

function getScoreBarColor(score) {
  if (score >= 70) return 'bg-gradient-to-r from-green-500 to-green-400';
  if (score >= 40) return 'bg-gradient-to-r from-amber-500 to-amber-400';
  return 'bg-gray-600';
}
```

---

## COMPONENT: CONTACT BUTTON

```tsx
function ContactButton({ type, available, value, icon }) {
  if (!available) {
    return (
      <button 
        disabled
        className="p-2 rounded-lg bg-[#242B33] text-gray-600 cursor-not-allowed"
        title={`No ${type} available`}
      >
        {icon}
      </button>
    );
  }
  
  const handleClick = () => {
    switch (type) {
      case 'email':
        window.location.href = `mailto:${value}`;
        break;
      case 'phone':
        window.location.href = `tel:${value}`;
        break;
      case 'twitter':
        window.open(`https://twitter.com/${value}`, '_blank');
        break;
    }
  };
  
  const colors = {
    email: 'text-blue-400 hover:bg-blue-500/20',
    phone: 'text-green-400 hover:bg-green-500/20',
    twitter: 'text-sky-400 hover:bg-sky-500/20',
  };
  
  return (
    <button 
      onClick={handleClick}
      className={`p-2 rounded-lg bg-[#242B33] transition-colors ${colors[type]}`}
      title={value}
    >
      {icon}
    </button>
  );
}
```

---

## COMPONENT: DIVISION BADGE (Colorful Pills)

```tsx
function DivisionBadge({ division }) {
  const config = {
    'FBS': { bg: 'bg-amber-500', text: 'text-black', label: 'FBS' },
    'FBS Power 4': { bg: 'bg-amber-500', text: 'text-black', label: 'P4' },
    'FBS Group of 5': { bg: 'bg-blue-500', text: 'text-white', label: 'G5' },
    'FCS': { bg: 'bg-green-500', text: 'text-white', label: 'FCS' },
    'D2': { bg: 'bg-purple-500', text: 'text-white', label: 'D2' },
    'DII': { bg: 'bg-purple-500', text: 'text-white', label: 'D2' },
    'Division II': { bg: 'bg-purple-500', text: 'text-white', label: 'D2' },
    'D3': { bg: 'bg-teal-500', text: 'text-white', label: 'D3' },
    'DIII': { bg: 'bg-teal-500', text: 'text-white', label: 'D3' },
    'Division III': { bg: 'bg-teal-500', text: 'text-white', label: 'D3' },
    'NAIA': { bg: 'bg-orange-500', text: 'text-white', label: 'NAIA' },
    'JUCO': { bg: 'bg-gray-500', text: 'text-white', label: 'JUCO' },
  };
  
  const style = config[division] || { bg: 'bg-gray-500', text: 'text-white', label: division };
  
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-bold ${style.bg} ${style.text}`}>
      {style.label}
    </span>
  );
}
```

---

## COMPONENT: CONFERENCE BADGE

```tsx
function ConferenceBadge({ conference }) {
  if (!conference) return null;
  
  return (
    <span className="px-2 py-0.5 rounded text-xs font-medium bg-[#242B33] text-gray-300 border border-[#2D353F]">
      {conference}
    </span>
  );
}
```

---

## COMPONENT: FILTER TOGGLE (Game-style)

```tsx
function FilterToggle({ active, onChange, label, accentColor = 'green' }) {
  const colors = {
    green: active ? 'bg-green-500/20 border-green-500 text-green-400' : 'bg-[#242B33] border-[#2D353F] text-gray-400',
    gold: active ? 'bg-amber-500/20 border-amber-500 text-amber-400' : 'bg-[#242B33] border-[#2D353F] text-gray-400',
  };
  
  return (
    <button
      onClick={onChange}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all ${colors[accentColor]}`}
    >
      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
        active ? 'border-current bg-current/20' : 'border-gray-500'
      }`}>
        {active && <Check className="h-3 w-3" />}
      </div>
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}
```

---

## COMPONENT: FILTER DROPDOWN (Sleek)

```tsx
function FilterDropdown({ value, options, onChange }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="bg-[#242B33] border-[#2D353F] text-white min-w-[140px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="bg-[#1A1F26] border-[#2D353F]">
        {options.map(option => (
          <SelectItem 
            key={option} 
            value={option}
            className="text-white hover:bg-[#242B33] focus:bg-[#242B33]"
          >
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
```

---

## EXPANDED CARD VIEW (Modal)

When user clicks a coach card, show expanded details:

```tsx
function CoachDetailModal({ coach, isOpen, onClose }) {
  const { data: tweets, isLoading: tweetsLoading } = useCoachTweets(coach.twitter);
  const { data: news, isLoading: newsLoading } = useCoachNews(coach.schoolName);
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-[#1A1F26] border-[#2D353F] text-white">
        {/* Header */}
        <div className="flex items-start gap-4 pb-4 border-b border-[#2D353F]">
          <div className="w-16 h-16 rounded-xl bg-[#242B33] flex items-center justify-center text-2xl font-bold text-[#D4A843]">
            {coach.firstName[0]}{coach.lastName[0]}
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-extrabold uppercase tracking-wide">
              {coach.firstName} {coach.lastName}
            </h2>
            <p className="text-[#D4A843] font-medium">{coach.schoolName}</p>
            <p className="text-gray-400 text-sm">{coach.positionTitle}</p>
            <div className="flex gap-2 mt-2">
              <DivisionBadge division={coach.division} />
              <ConferenceBadge conference={coach.conference} />
            </div>
          </div>
          
          {/* Contact Score */}
          <div className="text-center">
            <div className={`text-3xl font-bold ${getScoreColor(calculateContactScore(coach))}`}>
              {calculateContactScore(coach)}%
            </div>
            <div className="text-xs text-gray-500 uppercase">Contact Score</div>
          </div>
        </div>
        
        {/* Contact Info Grid */}
        <div className="grid grid-cols-3 gap-3 py-4">
          <ContactInfoCard 
            type="Email"
            value={coach.email}
            icon={<Mail className="h-5 w-5" />}
            available={!!coach.email}
          />
          <ContactInfoCard 
            type="Phone"
            value={coach.phone}
            icon={<Phone className="h-5 w-5" />}
            available={!!coach.phone}
          />
          <ContactInfoCard 
            type="Twitter"
            value={coach.twitter ? `@${coach.twitter}` : null}
            icon={<Twitter className="h-5 w-5" />}
            available={!!coach.twitter}
          />
        </div>
        
        {/* School Info */}
        <div className="p-4 bg-[#242B33] rounded-xl">
          <h4 className="text-sm font-bold uppercase tracking-wide text-gray-400 mb-3">
            School Information
          </h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Location:</span>
              <span className="ml-2 text-white">{coach.city}, {coach.state}</span>
            </div>
            <div>
              <span className="text-gray-500">Conference:</span>
              <span className="ml-2 text-white">{coach.conference}</span>
            </div>
            <div>
              <span className="text-gray-500">Division:</span>
              <span className="ml-2 text-white">{coach.division}</span>
            </div>
            {coach.schoolWebsite && (
              <div>
                <a 
                  href={coach.schoolWebsite} 
                  target="_blank"
                  className="text-[#D4A843] hover:underline"
                >
                  Visit School Website →
                </a>
              </div>
            )}
          </div>
        </div>
        
        {/* Twitter Feed - REAL DATA */}
        {coach.twitter && (
          <div className="mt-4">
            <h4 className="text-sm font-bold uppercase tracking-wide text-gray-400 mb-3 flex items-center gap-2">
              <Twitter className="h-4 w-4 text-sky-400" />
              Recent Tweets
            </h4>
            {tweetsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 bg-[#242B33]" />
                <Skeleton className="h-16 bg-[#242B33]" />
              </div>
            ) : tweets?.length > 0 ? (
              <div className="space-y-2">
                {tweets.slice(0, 3).map(tweet => (
                  <div key={tweet.id} className="p-3 bg-[#242B33] rounded-lg">
                    <p className="text-sm text-gray-300">{tweet.text}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {formatDistanceToNow(new Date(tweet.created_at))} ago
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No recent tweets found</p>
            )}
          </div>
        )}
        
        {/* News - REAL DATA */}
        <div className="mt-4">
          <h4 className="text-sm font-bold uppercase tracking-wide text-gray-400 mb-3 flex items-center gap-2">
            <Newspaper className="h-4 w-4" />
            Recent News
          </h4>
          {newsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 bg-[#242B33]" />
              <Skeleton className="h-12 bg-[#242B33]" />
            </div>
          ) : news?.length > 0 ? (
            <div className="space-y-2">
              {news.slice(0, 3).map((item, i) => (
                <a 
                  key={i}
                  href={item.url}
                  target="_blank"
                  className="block p-3 bg-[#242B33] rounded-lg hover:bg-[#2D353F] transition-colors"
                >
                  <p className="text-sm text-white font-medium">{item.title}</p>
                  <p className="text-xs text-gray-500 mt-1">{item.source}</p>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No recent news found</p>
          )}
        </div>
        
        {/* Action Buttons */}
        <div className="flex gap-3 mt-6 pt-4 border-t border-[#2D353F]">
          <Button 
            className="flex-1 bg-[#D4A843] hover:bg-[#B8942F] text-black font-bold"
          >
            <Mail className="h-4 w-4 mr-2" />
            Contact Coach
          </Button>
          <Button 
            variant="outline"
            className="border-[#2D353F] hover:bg-[#242B33]"
          >
            <Heart className="h-4 w-4 mr-2" />
            Save
          </Button>
          <Button 
            variant="outline"
            className="border-[#2D353F] hover:bg-[#242B33]"
          >
            <Share className="h-4 w-4 mr-2" />
            Share
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ContactInfoCard({ type, value, icon, available }) {
  return (
    <div className={`p-3 rounded-xl text-center ${
      available ? 'bg-[#242B33]' : 'bg-[#242B33]/50'
    }`}>
      <div className={`mb-2 ${available ? 'text-[#D4A843]' : 'text-gray-600'}`}>
        {icon}
      </div>
      <div className="text-xs text-gray-500 uppercase mb-1">{type}</div>
      {available ? (
        <div className="text-sm text-white truncate">{value}</div>
      ) : (
        <div className="text-sm text-gray-600">Not available</div>
      )}
    </div>
  );
}
```

---

## KEY DIFFERENCES FROM FIGMA PLAYER CARDS

| Figma (Players) | Our Version (Coaches) |
|-----------------|----------------------|
| OVR Rating (91) | Contact Score % |
| SPD/STR/AWR stats | Email/Phone/Twitter availability |
| Star rating ⭐⭐⭐⭐ | Division badge (FCS, D2, etc) |
| Interest Level bar | Contact Info completeness bar |
| "Recruit" button | Contact buttons (email/call/tweet) |
| Height/Weight | School location |
| High School | Conference |

---

## GAMIFICATION ELEMENTS (Using REAL Data)

### 1. Contact Score (0-100%)
Based on available contact info:
- Email available: +40%
- Phone available: +30%
- Twitter available: +30%

### 2. Progress Bar
Visual representation of contact info completeness

### 3. Color-coded Status
- Green glow: Full contact info (70%+)
- Amber glow: Partial info (40-69%)
- Gray: Missing info (<40%)

### 4. Interactive Buttons
- Hover effects
- Click feedback
- Disabled states for missing data

### 5. Card Hover Effects
- Border highlight
- Subtle lift
- Name color change

---

## DO NOT ADD (Fake Data)

```
❌ Win-Loss records
❌ Years experience numbers
❌ NFL placement counts
❌ Transfer counts
❌ Portal activity levels
❌ Hiring mode labels
❌ Star ratings for coaches
❌ "Interest level" from coaches
❌ Match percentages
```

---

## SUMMARY

Transform the UI to feel premium and game-like while only showing REAL data:

| Visual Element | Data Source | Status |
|----------------|-------------|--------|
| Coach name | coaches table | ✅ REAL |
| School + Mascot | schools table | ✅ REAL |
| Division badge | schools table | ✅ REAL |
| Conference badge | schools table | ✅ REAL |
| Position | coaches table | ✅ REAL |
| Email button | coaches table | ✅ REAL |
| Phone button | coaches table | ✅ REAL |
| Twitter button | coaches table | ✅ REAL |
| Contact Score % | Calculated from above | ✅ REAL |
| Recent tweets | Twitter API | ✅ REAL |
| Recent news | Google API | ✅ REAL |
| User stats | our tracking | ✅ REAL |

**The gamification comes from the VISUAL DESIGN, not fake data!**

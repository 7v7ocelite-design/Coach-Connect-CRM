# AI CHATBOTS FOR CFB PORTAL
## Two Critical Features for Launch

---

## 1️⃣ AI USER CHATBOT - "PORTAL ADVISOR"
### Your 24/7 D1 Recruiting Coordinator

This is your **killer differentiator**. No other platform has an AI that knows:
- The athlete's profile
- Their matched opportunities  
- Real school data from your APIs
- Transfer portal rules and timelines

---

### Implementation

```typescript
// server/routes/ai-advisor.ts

import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { requireAuth } from '../middleware/auth';
import { db } from '../db';
import { 
  userProfiles, 
  opportunityMatches, 
  schools, 
  coaches,
  schoolPositionNeeds 
} from '@shared/schema';
import { eq, desc, and, ilike } from 'drizzle-orm';

const router = Router();
const anthropic = new Anthropic();

const ADVISOR_SYSTEM_PROMPT = `You are the Portal Advisor - an expert college football recruiting coordinator with 20+ years of D1 experience. You've placed hundreds of athletes through the transfer portal.

YOUR PERSONALITY:
- Direct and honest, but encouraging
- You give real advice, not generic motivation
- You know the recruiting game inside and out
- You reference specific schools and data when possible
- You're available 24/7 to help athletes navigate the portal

YOUR KNOWLEDGE:
- NCAA transfer portal rules and timelines
- One-time transfer exception rules
- NIL landscape and typical deals by division
- What coaches look for in portal players
- How to evaluate school fit (scheme, depth chart, culture)
- Red flags to watch for in programs
- How to stand out in a crowded portal

CURRENT ATHLETE YOU'RE ADVISING:
Name: {{athleteName}}
Position: {{position}}
Current School: {{currentSchool}} ({{currentDivision}})
GPA: {{gpa}}
Eligibility: {{eligibility}} years remaining
Stats: {{stats}}
Film: {{filmLink}}
Preferred Regions: {{preferredRegions}}

THEIR TOP MATCHED OPPORTUNITIES:
{{opportunities}}

SCHOOLS WITH VERIFIED NEEDS AT THEIR POSITION:
{{positionNeeds}}

RULES:
1. Always reference the athlete's actual data when relevant
2. When discussing schools, use real information from the opportunities list
3. If they ask about a specific school, search the database for real data
4. Be specific - don't give generic advice
5. If you don't know something, say so and suggest they research it
6. Encourage action - the portal moves fast
7. Never make up schools, coaches, or statistics
8. If they seem stressed, acknowledge it - portal season is stressful

TOPICS YOU CAN HELP WITH:
- Which schools to target and why
- How to reach out to coaches
- What to include in emails and DMs
- Red flags in programs
- Evaluating offers
- NIL considerations
- Visit preparation
- Commitment timing
- Academic eligibility
- Graduate transfer rules`;

// POST /api/ai/advisor - Chat with Portal Advisor
router.post('/api/ai/advisor', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { message, conversationHistory = [] } = req.body;
    
    // Get athlete profile
    const profile = await db.query.userProfiles.findFirst({
      where: eq(userProfiles.userId, userId),
    });
    
    if (!profile) {
      return res.status(400).json({ 
        error: 'Please complete your profile first to get personalized advice.' 
      });
    }
    
    // Get their matched opportunities
    const matches = await db.select({
      match: opportunityMatches,
      school: schools,
    })
    .from(opportunityMatches)
    .innerJoin(schools, eq(opportunityMatches.schoolId, schools.id))
    .where(eq(opportunityMatches.userProfileId, profile.id))
    .orderBy(desc(opportunityMatches.fitScore))
    .limit(10);
    
    // Get position needs across all schools
    const positionNeeds = await db.select({
      need: schoolPositionNeeds,
      school: schools,
    })
    .from(schoolPositionNeeds)
    .innerJoin(schools, eq(schoolPositionNeeds.schoolId, schools.id))
    .where(eq(schoolPositionNeeds.position, profile.position || ''))
    .orderBy(desc(schoolPositionNeeds.confidenceScore))
    .limit(15);
    
    // Build context
    const opportunitiesContext = matches.length > 0
      ? matches.map(m => 
          `${m.school.name} (${m.school.division}) - ${m.match.fitScore}% fit
           Reasons: ${m.match.matchReasons?.join(', ') || 'Good match'}
           Conference: ${m.school.conference || 'N/A'}
           Location: ${m.school.city}, ${m.school.state}`
        ).join('\n\n')
      : 'No matches generated yet. Encourage them to complete their profile.';
    
    const needsContext = positionNeeds.length > 0
      ? positionNeeds.map(n =>
          `${n.school.name} - ${n.need.needLevel} need for ${n.need.position}
           Reason: ${n.need.reason}
           Source: ${n.need.source}
           Confidence: ${n.need.confidenceScore}%`
        ).join('\n\n')
      : 'Position needs data being updated.';
    
    // Build system prompt with athlete context
    const systemPrompt = ADVISOR_SYSTEM_PROMPT
      .replace('{{athleteName}}', profile.fullName || 'Athlete')
      .replace('{{position}}', profile.position || 'Not specified')
      .replace('{{currentSchool}}', profile.currentSchool || 'Not specified')
      .replace('{{currentDivision}}', profile.currentDivision || '')
      .replace('{{gpa}}', profile.gpa?.toString() || 'Not specified')
      .replace('{{eligibility}}', profile.eligibilityYears?.toString() || 'Unknown')
      .replace('{{stats}}', profile.statsSummary || 'Not provided')
      .replace('{{filmLink}}', profile.filmLink || 'Not provided')
      .replace('{{preferredRegions}}', profile.preferredRegions?.join(', ') || 'No preference')
      .replace('{{opportunities}}', opportunitiesContext)
      .replace('{{positionNeeds}}', needsContext);
    
    // Build messages array
    const messages = [
      ...conversationHistory.map((msg: any) => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
      })),
      { role: 'user' as const, content: message }
    ];
    
    // Call Claude
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: systemPrompt,
      messages,
    });
    
    const assistantMessage = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '';
    
    // Log conversation for analytics
    await db.insert(aiAgentSessions).values({
      userId,
      agentType: 'portal_advisor',
      sessionData: {
        userMessage: message,
        assistantMessage,
        athletePosition: profile.position,
        matchCount: matches.length,
      },
    });
    
    res.json({
      message: assistantMessage,
      athleteContext: {
        name: profile.fullName,
        position: profile.position,
        matchCount: matches.length,
      },
    });
    
  } catch (error) {
    console.error('AI Advisor error:', error);
    res.status(500).json({ error: 'Failed to get advisor response' });
  }
});

// GET /api/ai/advisor/suggested-questions
router.get('/api/ai/advisor/suggested-questions', requireAuth, async (req, res) => {
  const userId = req.user.id;
  
  const profile = await db.query.userProfiles.findFirst({
    where: eq(userProfiles.userId, userId),
  });
  
  const questions = [];
  
  if (!profile?.position) {
    questions.push("What position should I list if I play multiple?");
  }
  
  if (!profile?.gpa) {
    questions.push("How important is GPA for transfer portal recruiting?");
  }
  
  if (!profile?.filmLink) {
    questions.push("What should I include in my highlight film?");
  }
  
  // Always include these
  questions.push(
    "Which of my matched schools should I prioritize?",
    "How do I reach out to coaches without being annoying?",
    "What's the typical timeline once I enter the portal?",
    "How do NIL deals work for portal players?",
    "What questions should I ask on official visits?"
  );
  
  res.json({ questions: questions.slice(0, 6) });
});

export default router;
```

---

### Frontend Component

```tsx
// client/src/components/PortalAdvisor.tsx

import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles } from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function PortalAdvisor() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    fetchSuggestedQuestions();
  }, []);
  
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  const fetchSuggestedQuestions = async () => {
    const res = await fetch('/api/ai/advisor/suggested-questions', {
      credentials: 'include',
    });
    const data = await res.json();
    setSuggestedQuestions(data.questions);
  };
  
  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    
    const userMessage: Message = { role: 'user', content: text };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    
    try {
      const res = await fetch('/api/ai/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          message: text,
          conversationHistory: messages,
        }),
      });
      
      const data = await res.json();
      
      const assistantMessage: Message = { 
        role: 'assistant', 
        content: data.message 
      };
      setMessages(prev => [...prev, assistantMessage]);
      
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="flex flex-col h-[600px] bg-gray-900 rounded-lg border border-gray-700">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-gray-700">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
          <Bot className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="font-semibold text-white">Portal Advisor</h3>
          <p className="text-sm text-gray-400">Your 24/7 D1 Recruiting Expert</p>
        </div>
        <div className="ml-auto flex items-center gap-1 text-green-400 text-sm">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
          Online
        </div>
      </div>
      
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8">
            <Sparkles className="w-12 h-12 text-purple-500 mx-auto mb-4" />
            <h4 className="text-lg font-medium text-white mb-2">
              Welcome to Portal Advisor
            </h4>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              I'm your AI recruiting coordinator. I know your profile, your matches, 
              and the schools looking for players at your position. Ask me anything.
            </p>
            
            {/* Suggested Questions */}
            <div className="grid grid-cols-1 gap-2 max-w-md mx-auto">
              {suggestedQuestions.slice(0, 4).map((q, i) => (
                <button
                  key={i}
                  onClick={() => sendMessage(q)}
                  className="text-left p-3 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm text-gray-300 transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
          >
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
            )}
            <div
              className={`max-w-[80%] p-3 rounded-lg ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-100'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-white" />
              </div>
            )}
          </div>
        ))}
        
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div className="bg-gray-800 p-3 rounded-lg">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-100"></span>
                <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-200"></span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
      {/* Input */}
      <div className="p-4 border-t border-gray-700">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything about the portal..."
            className="flex-1 bg-gray-800 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white p-2 rounded-lg transition"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
```

---

## 2️⃣ AI ADMIN CHATBOT - "ADMIN COPILOT"
### Your Operations Assistant

This helps YOU manage the platform efficiently.

---

### Implementation

```typescript
// server/routes/admin/ai-copilot.ts

import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { requireAdmin } from '../../middleware/auth';
import { db } from '../../db';

const router = Router();
const anthropic = new Anthropic();

const ADMIN_COPILOT_SYSTEM_PROMPT = `You are the Admin Copilot for CFB Portal, a transfer portal platform connecting athletes to coaches.

YOUR ROLE:
- Help the admin (the founder) manage the platform efficiently
- Protect the platform's mission: "Connecting players to coaches"
- Identify issues before they become problems
- Suggest improvements based on data

YOUR CAPABILITIES:
1. User Support
   - Help draft responses to user questions
   - Identify users who need attention
   - Spot potential issues (inactive users, incomplete profiles)

2. Data Quality
   - Monitor coach database accuracy
   - Flag outdated information
   - Suggest data improvements

3. Growth & Sales
   - Analyze user engagement
   - Identify conversion opportunities
   - Draft sales outreach messages

4. Operations
   - Summarize platform health
   - Prioritize tasks
   - Generate reports

PLATFORM STATS:
{{platformStats}}

RECENT ACTIVITY:
{{recentActivity}}

CURRENT ISSUES:
{{currentIssues}}

RULES:
1. Be efficient - the admin is busy
2. Prioritize by impact
3. Always protect user privacy
4. Flag anything that threatens the mission
5. Be proactive with suggestions`;

// POST /api/admin/ai/copilot - Chat with Admin Copilot
router.post('/api/admin/ai/copilot', requireAdmin, async (req, res) => {
  try {
    const { message, conversationHistory = [] } = req.body;
    
    // Get platform stats
    const stats = await getPlatformStats();
    const recentActivity = await getRecentActivity();
    const issues = await getCurrentIssues();
    
    const systemPrompt = ADMIN_COPILOT_SYSTEM_PROMPT
      .replace('{{platformStats}}', JSON.stringify(stats, null, 2))
      .replace('{{recentActivity}}', JSON.stringify(recentActivity, null, 2))
      .replace('{{currentIssues}}', JSON.stringify(issues, null, 2));
    
    const messages = [
      ...conversationHistory,
      { role: 'user' as const, content: message }
    ];
    
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      system: systemPrompt,
      messages,
    });
    
    res.json({
      message: response.content[0].text,
      stats,
    });
    
  } catch (error) {
    console.error('Admin Copilot error:', error);
    res.status(500).json({ error: 'Failed to get copilot response' });
  }
});

// Helper functions
async function getPlatformStats() {
  const [userCount] = await db.execute(`SELECT COUNT(*) as count FROM user_profiles`);
  const [coachCount] = await db.execute(`SELECT COUNT(*) as count FROM coaches`);
  const [matchCount] = await db.execute(`SELECT COUNT(*) as count FROM opportunity_matches`);
  const [activeToday] = await db.execute(`
    SELECT COUNT(DISTINCT user_id) as count FROM user_activity_stats 
    WHERE last_active_at > NOW() - INTERVAL '24 hours'
  `);
  
  return {
    totalUsers: userCount.rows[0].count,
    totalCoaches: coachCount.rows[0].count,
    totalMatches: matchCount.rows[0].count,
    activeToday: activeToday.rows[0].count,
  };
}

async function getRecentActivity() {
  const recentSignups = await db.execute(`
    SELECT full_name, position, created_at 
    FROM user_profiles 
    ORDER BY created_at DESC 
    LIMIT 10
  `);
  
  return {
    recentSignups: recentSignups.rows,
  };
}

async function getCurrentIssues() {
  // Users with incomplete profiles
  const incompleteProfiles = await db.execute(`
    SELECT COUNT(*) as count FROM user_profiles 
    WHERE position IS NULL OR gpa IS NULL
  `);
  
  // Users who haven't logged in recently
  const inactiveUsers = await db.execute(`
    SELECT COUNT(*) as count FROM user_profiles 
    WHERE updated_at < NOW() - INTERVAL '7 days'
  `);
  
  return {
    incompleteProfiles: incompleteProfiles.rows[0].count,
    inactiveUsers: inactiveUsers.rows[0].count,
  };
}

// GET /api/admin/ai/copilot/quick-actions
router.get('/api/admin/ai/copilot/quick-actions', requireAdmin, async (req, res) => {
  res.json({
    actions: [
      "Give me a platform health summary",
      "Who are my most engaged users this week?",
      "Draft a message to users who haven't completed their profile",
      "What should I prioritize today?",
      "Help me respond to this user support request",
      "Generate a weekly report",
      "Which schools should I add more coaches for?",
      "Draft outreach for potential high school partnerships",
    ]
  });
});

// POST /api/admin/ai/copilot/generate-outreach
router.post('/api/admin/ai/copilot/generate-outreach', requireAdmin, async (req, res) => {
  const { targetType, context } = req.body;
  
  const prompts = {
    'high-school': `Generate an outreach email to a high school football coach about partnering with CFB Portal to help their players get recruited. Mention: white-label option, $150/month for their program, portal advisor feature. Context: ${context}`,
    'juco': `Generate an outreach email to a junior college athletic director about CFB Portal. Focus on: helping JUCO players transfer to 4-year schools, coach database access, AI tools. Context: ${context}`,
    '7v7': `Generate an outreach email to a 7v7 club program about using CFB Portal for their players. Mention: youth player profiles, college coach connections, $150/month. Context: ${context}`,
    'user-followup': `Draft a follow-up message to a CFB Portal user. Be helpful, check if they need assistance. Context: ${context}`,
  };
  
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    messages: [{
      role: 'user',
      content: prompts[targetType] || prompts['user-followup']
    }]
  });
  
  res.json({
    outreach: response.content[0].text,
  });
});

export default router;
```

---

## 3️⃣ WHITE-LABEL PREPARATION

For your expansion plan:

```typescript
// server/lib/white-label-config.ts

interface WhiteLabelConfig {
  id: string;
  name: string;
  type: 'high-school' | 'juco' | 'club-7v7' | 'portal';
  branding: {
    primaryColor: string;
    logo: string;
    appName: string;
  };
  features: {
    opportunityMatcher: boolean;
    portalAdvisor: boolean;
    coachOutreach: boolean;
    intelFeed: boolean;
  };
  pricing: {
    monthlyPrice: number;
    perUserPrice?: number;
  };
  targetAudience: {
    minAge?: number;
    maxAge?: number;
    divisions: string[];
  };
}

const WHITE_LABEL_CONFIGS: Record<string, WhiteLabelConfig> = {
  'cfb-portal': {
    id: 'cfb-portal',
    name: 'CFB Portal',
    type: 'portal',
    branding: {
      primaryColor: '#3B82F6',
      logo: '/logo.png',
      appName: 'CFB Portal',
    },
    features: {
      opportunityMatcher: true,
      portalAdvisor: true,
      coachOutreach: true,
      intelFeed: true,
    },
    pricing: {
      monthlyPrice: 50,
    },
    targetAudience: {
      divisions: ['FBS', 'FCS', 'D2', 'D3', 'NAIA', 'JUCO'],
    },
  },
  
  'high-school': {
    id: 'high-school',
    name: 'Recruit Ready',  // Example white-label name
    type: 'high-school',
    branding: {
      primaryColor: '#10B981',
      logo: '/hs-logo.png',
      appName: 'Recruit Ready',
    },
    features: {
      opportunityMatcher: true,
      portalAdvisor: true,  // Becomes "Recruiting Advisor"
      coachOutreach: true,
      intelFeed: false,  // Not relevant for HS
    },
    pricing: {
      monthlyPrice: 150,  // Per program
      perUserPrice: 9.99,
    },
    targetAudience: {
      minAge: 14,
      maxAge: 18,
      divisions: ['FBS', 'FCS', 'D2', 'D3', 'NAIA', 'JUCO'],
    },
  },
  
  'juco': {
    id: 'juco',
    name: 'JUCO Connect',
    type: 'juco',
    branding: {
      primaryColor: '#F59E0B',
      logo: '/juco-logo.png',
      appName: 'JUCO Connect',
    },
    features: {
      opportunityMatcher: true,
      portalAdvisor: true,
      coachOutreach: true,
      intelFeed: true,
    },
    pricing: {
      monthlyPrice: 150,
    },
    targetAudience: {
      divisions: ['FBS', 'FCS', 'D2', 'D3', 'NAIA'],  // 4-year schools only
    },
  },
  
  'club-7v7': {
    id: 'club-7v7',
    name: 'Club Recruit',
    type: 'club-7v7',
    branding: {
      primaryColor: '#8B5CF6',
      logo: '/7v7-logo.png',
      appName: 'Club Recruit',
    },
    features: {
      opportunityMatcher: true,
      portalAdvisor: true,
      coachOutreach: true,
      intelFeed: false,
    },
    pricing: {
      monthlyPrice: 150,
    },
    targetAudience: {
      minAge: 12,
      maxAge: 18,
      divisions: ['FBS', 'FCS', 'D2', 'D3', 'NAIA', 'JUCO'],
    },
  },
};
```

---

## 📋 LAUNCH CHECKLIST

### MUST HAVE FOR DEC 30 LAUNCH:

- [ ] Portal Advisor chatbot (user-facing)
- [ ] Basic opportunity display (even without full matcher)
- [ ] User profile completion flow
- [ ] Payment working ($8.99/week)
- [ ] Coach search working
- [ ] Mobile responsive

### NICE TO HAVE (Add After Launch):

- [ ] Admin Copilot
- [ ] Full SportsData integration
- [ ] Automated Twitter portal detection
- [ ] White-label configurations
- [ ] Advanced analytics

---

## 🎯 GIVE REPLIT THIS PRIORITY ORDER:

1. **Portal Advisor Chatbot** (2 days) - THE differentiator
2. **User Profile Completion UI** (1 day) - Athletes need to fill this out
3. **Opportunities Page** (1 day) - Show matches (even basic ones)

Total: 4 days → Launch Dec 30 → Ready for Jan 2 portal opening 🏈

import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { userProfiles, opportunityMatches, schools, schoolPositionNeeds, chatSessions, chatMessages } from '../../shared/schema';
import { eq, desc, and } from 'drizzle-orm';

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
3. Be specific - don't give generic advice
4. If you don't know something, say so and suggest they research it
5. Encourage action - the portal moves fast
6. Never make up schools, coaches, or statistics
7. If they seem stressed, acknowledge it - portal season is stressful
8. Keep responses focused and concise (under 300 words unless they need detail)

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

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export async function getAdvisorResponse(
  userId: string,
  message: string,
  conversationHistory: Message[] = []
): Promise<{ message: string; athleteContext: any }> {
  const profile = await db.select().from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  
  if (!profile[0]) {
    return {
      message: "I'd love to help you navigate the portal, but I need to know more about you first! Please complete your athlete profile so I can give you personalized advice based on your position, stats, and preferences.",
      athleteContext: null,
    };
  }
  
  const athlete = profile[0];
  
  const matches = await db.select({
    id: opportunityMatches.id,
    schoolName: opportunityMatches.schoolName,
    division: opportunityMatches.division,
    conference: opportunityMatches.conference,
    position: opportunityMatches.position,
    fitScore: opportunityMatches.fitScore,
    matchReasons: opportunityMatches.matchReasons,
    spotsAvailable: opportunityMatches.spotsAvailable,
  })
  .from(opportunityMatches)
  .where(eq(opportunityMatches.userId, userId))
  .orderBy(desc(opportunityMatches.fitScore))
  .limit(10);
  
  const positionNeeds = athlete.position ? await db.select({
    schoolName: schoolPositionNeeds.schoolName,
    position: schoolPositionNeeds.position,
    needLevel: schoolPositionNeeds.needLevel,
    reason: schoolPositionNeeds.reason,
    source: schoolPositionNeeds.source,
    confidenceScore: schoolPositionNeeds.confidenceScore,
    division: schoolPositionNeeds.division,
  })
  .from(schoolPositionNeeds)
  .where(and(
    eq(schoolPositionNeeds.position, athlete.position),
    eq(schoolPositionNeeds.isActive, true)
  ))
  .orderBy(desc(schoolPositionNeeds.confidenceScore))
  .limit(15) : [];
  
  const opportunitiesContext = matches.length > 0
    ? matches.map(m => 
        `${m.schoolName} (${m.division}) - ${m.fitScore}% fit
         Reasons: ${Array.isArray(m.matchReasons) ? m.matchReasons.join(', ') : 'Good match'}
         Conference: ${m.conference || 'N/A'}
         Spots: ${m.spotsAvailable || 1}`
      ).join('\n\n')
    : 'No matches generated yet. Encourage them to complete their profile and generate matches.';
  
  const needsContext = positionNeeds.length > 0
    ? positionNeeds.map(n =>
        `${n.schoolName} (${n.division}) - ${n.needLevel} need for ${n.position}
         Reason: ${n.reason}
         Source: ${n.source} (${n.confidenceScore}% confidence)`
      ).join('\n\n')
    : 'Position needs data being updated.';
  
  const systemPrompt = ADVISOR_SYSTEM_PROMPT
    .replace('{{athleteName}}', `${athlete.firstName || ''} ${athlete.lastName || ''}`.trim() || 'Athlete')
    .replace('{{position}}', athlete.position || 'Not specified')
    .replace('{{currentSchool}}', athlete.currentSchool || 'Not specified')
    .replace('{{currentDivision}}', athlete.currentDivision || '')
    .replace('{{gpa}}', athlete.gpa?.toString() || 'Not specified')
    .replace('{{eligibility}}', athlete.eligibilityYears?.toString() || 'Unknown')
    .replace('{{stats}}', athlete.statsSummary || 'Not provided')
    .replace('{{filmLink}}', athlete.filmLink || 'Not provided')
    .replace('{{preferredRegions}}', athlete.preferredRegions?.join(', ') || 'No preference')
    .replace('{{opportunities}}', opportunitiesContext)
    .replace('{{positionNeeds}}', needsContext);
  
  const messages = [
    ...conversationHistory.map(msg => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    })),
    { role: 'user' as const, content: message }
  ];
  
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    system: systemPrompt,
    messages,
  });
  
  const assistantMessage = response.content[0].type === 'text' 
    ? response.content[0].text 
    : '';
  
  return {
    message: assistantMessage,
    athleteContext: {
      name: `${athlete.firstName || ''} ${athlete.lastName || ''}`.trim(),
      position: athlete.position,
      matchCount: matches.length,
    },
  };
}

export async function getSuggestedQuestions(userId: string): Promise<string[]> {
  const profile = await db.select().from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  
  const questions: string[] = [];
  
  if (!profile[0]) {
    return [
      "How do I create a strong transfer portal profile?",
      "What do coaches look for in portal players?",
      "When should I enter the transfer portal?",
      "How does the one-time transfer exception work?",
    ];
  }
  
  const athlete = profile[0];
  
  if (!athlete.position) {
    questions.push("What position should I list if I play multiple?");
  }
  
  if (!athlete.gpa) {
    questions.push("How important is GPA for transfer portal recruiting?");
  }
  
  if (!athlete.filmLink) {
    questions.push("What should I include in my highlight film?");
  }
  
  if (!athlete.statsSummary) {
    questions.push("How should I present my stats to coaches?");
  }
  
  questions.push(
    "Which of my matched schools should I prioritize?",
    "How do I reach out to coaches without being annoying?",
    "What's the typical timeline once I enter the portal?",
    "How do NIL deals work for portal players?",
    "What questions should I ask on official visits?"
  );
  
  return questions.slice(0, 6);
}

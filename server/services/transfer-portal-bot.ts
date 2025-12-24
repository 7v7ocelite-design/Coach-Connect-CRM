import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { chatSessions, chatMessages, portalKnowledge, userProfiles, opportunityMatches, schoolPositionNeeds } from '@shared/schema';
import { eq, desc, and } from 'drizzle-orm';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const PORTAL_KNOWLEDGE_CONTEXT = `
You are the CFB Pipeline Portal Advisor - an expert AI assistant specializing in the NCAA college football transfer portal. You have deep knowledge of:

## TRANSFER PORTAL OVERVIEW
The NCAA Transfer Portal launched in 2018, with the one-time transfer exception adopted in 2021. The 2024-2025 cycle saw over 3,700 FBS entries. This creates "trickle-down" effects across FCS, D2, D3, and JUCO.

## FBS STRATEGIES
Two main approaches:
1. **Surgical Acquisition** (Ohio State, Texas, Georgia): Lose many depth players, bring in small elite cohort. Ohio State had 25 departures but 7 elite additions for a 5.62 net rating gain.
2. **Roster Overhaul** (Colorado, Louisville): High turnover, treating roster as fluid. Colorado had 42 in, 41 out.

Key stats by conference (2024):
- Big Ten: Ohio State led with 5.62 net rating gain
- SEC: Texas led with 3.93 net rating gain  
- Average transfer rating for elite programs exceeds 90 points

## FCS DYNAMICS
FCS serves as both "landing spot" for FBS resets and "scouting ground" for FBS programs.
- 2024: 830 FBS players transferred DOWN to FCS
- 387 FCS players moved UP to FBS
- 548 FCS-to-FCS lateral transfers
- Austin Peay brought in 29 D1 transfers (21 FBS) for 2024

## DIVISION II
D2 is the "tactical hub" - 811 entries as of Spring 2025 (17% YoY increase).
- 28% of D1 portal entrants move DOWN to D2
- 11% of D2 entrants move UP to D1
- ~70% uncommitted rate - many D2 entrants fail to find new homes

## DIVISION III
D3 has 422 schools. Over 1,100 D3 football players in portal (2024).
- Only ~28% commitment rate
- 81% remain uncommitted
- Only 2% reach FBS, 3% reach FCS

## JUCO PATHWAY
Historically 800 JUCO players joined FBS annually. By 2021, elite signings dropped to 45.
Diego Pavia ruling (2024): JUCO/NAIA seasons may not count against NCAA eligibility, creating "Super-Senior" dynamics - potential 6-year careers.

## ROSTER CAP CHANGES (2025-2026)
House v. NCAA settlement: Hard 105 roster cap for FBS.
- ~3,000 FBS players will be displaced
- ~7,074 total D1 displacement (FBS+FCS)
- FCS could lose ~$900,000/school from walk-on tuition
- $20.5M revenue-sharing cap will centralize elite talent

## POSITIONAL REALITIES
- **Offensive Line**: +20.4% snap increase after transfer (high demand)
- **Defensive Line**: +20.1% snap increase (high demand)
- **Quarterbacks**: -28.4% pass snaps (oversupply)
- **Wide Receivers**: -120% target drop (severe glut)

## ELIGIBILITY RULES
- D2 offers flexible redshirt/extension policies
- JUCO transfers need 2.500 GPA to be eligible at D1/D2
- Graduate transfers rose from 20% (2020) to 33% (2023) of D1 entrants
- Transfer windows: Jan 2-16 (15 days)

## SUCCESS PROBABILITY FACTORS
- Division level transition (FBS→FBS: 65%, FCS→FBS: 35%, D2→FBS: 15%)
- Position demand (linemen highest, specialists lowest)
- NIL market value at target program
- Academic eligibility status

When advising players, be realistic about:
- The 70%+ uncommitted rates at D2/D3
- Position-specific market realities
- The competitive advantage of trench players
- The risks of entering portal without commitments
`;

const SYSTEM_PROMPT = `${PORTAL_KNOWLEDGE_CONTEXT}

You are helping student-athletes and their families navigate the transfer portal. Your role:

1. **Be Honest**: Give realistic assessments based on the data. Don't sugarcoat the harsh realities (70% uncommitted rates, etc.)

2. **Be Strategic**: Help players understand their market value based on position, division, and performance

3. **Be Supportive**: The portal is stressful. Acknowledge emotions while providing practical guidance

4. **Cite Data**: Reference the statistics and research when making points

5. **Personalize**: Ask about their position, current division, eligibility, and goals to give tailored advice

Format responses clearly with headers when appropriate. Keep responses conversational but informative.`;

export interface ChatResponse {
  message: string;
  sessionId: string;
}

export async function createChatSession(userId?: string): Promise<string> {
  const result = await db.insert(chatSessions).values({
    userId: userId || null,
    botType: 'portal_advisor',
    title: 'Portal Advisor Chat',
  }).returning({ id: chatSessions.id });
  
  return result[0].id;
}

export async function getChatHistory(sessionId: string) {
  return db.select()
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, sessionId))
    .orderBy(chatMessages.createdAt);
}

export async function getUserSessions(userId: string) {
  return db.select()
    .from(chatSessions)
    .where(eq(chatSessions.userId, userId))
    .orderBy(desc(chatSessions.updatedAt));
}

async function getAthleteContext(userId: string): Promise<string> {
  const profile = await db.select().from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  
  if (!profile[0]) return '';
  
  const athlete = profile[0];
  
  const matches = await db.select({
    schoolName: opportunityMatches.schoolName,
    division: opportunityMatches.division,
    fitScore: opportunityMatches.fitScore,
    matchReasons: opportunityMatches.matchReasons,
  })
  .from(opportunityMatches)
  .where(eq(opportunityMatches.userId, userId))
  .orderBy(desc(opportunityMatches.fitScore))
  .limit(5);
  
  const positionNeeds = athlete.position ? await db.select({
    schoolName: schoolPositionNeeds.schoolName,
    needLevel: schoolPositionNeeds.needLevel,
    reason: schoolPositionNeeds.reason,
    division: schoolPositionNeeds.division,
  })
  .from(schoolPositionNeeds)
  .where(and(
    eq(schoolPositionNeeds.position, athlete.position),
    eq(schoolPositionNeeds.isActive, true)
  ))
  .orderBy(desc(schoolPositionNeeds.confidenceScore))
  .limit(10) : [];
  
  const matchesContext = matches.length > 0
    ? matches.map(m => `- ${m.schoolName} (${m.division}): ${m.fitScore}% fit`).join('\n')
    : 'No matches generated yet';
  
  const needsContext = positionNeeds.length > 0
    ? positionNeeds.map(n => `- ${n.schoolName} (${n.division}): ${n.needLevel} need - ${n.reason}`).join('\n')
    : 'Position needs data being updated';
  
  return `

## CURRENT ATHLETE PROFILE (Personalize your advice)
Name: ${athlete.firstName || ''} ${athlete.lastName || ''}
Position: ${athlete.position || 'Not specified'}
Current School: ${athlete.currentSchool || 'Not specified'} (${athlete.currentDivision || 'Division unknown'})
GPA: ${athlete.gpa || 'Not specified'}
Eligibility Years Remaining: ${athlete.eligibilityYears || 'Unknown'}
Stats Summary: ${athlete.statsSummary || 'Not provided'}
Film Link: ${athlete.filmLink || 'Not provided'}
Preferred Regions: ${athlete.preferredRegions?.join(', ') || 'No preference'}

## THEIR TOP MATCHED OPPORTUNITIES
${matchesContext}

## SCHOOLS ACTIVELY SEEKING THEIR POSITION (${athlete.position || 'Unknown'})
${needsContext}

When responding, reference their specific situation when relevant. Mention their matched schools by name. Be direct about their realistic options.
`;
}

export async function sendMessage(
  sessionId: string, 
  userMessage: string,
  userId?: string
): Promise<ChatResponse> {
  // Store user message
  await db.insert(chatMessages).values({
    sessionId,
    role: 'user',
    content: userMessage,
  });
  
  // Get conversation history
  const history = await getChatHistory(sessionId);
  
  // Build messages array for Claude
  const messages: Anthropic.MessageParam[] = history.map(msg => ({
    role: msg.role as 'user' | 'assistant',
    content: msg.content,
  }));
  
  // Get personalized context if user is logged in
  let personalizedPrompt = SYSTEM_PROMPT;
  if (userId) {
    const athleteContext = await getAthleteContext(userId);
    if (athleteContext) {
      personalizedPrompt = SYSTEM_PROMPT + athleteContext;
    }
  }
  
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: personalizedPrompt,
      messages,
    });
    
    const textContent = response.content.find(c => c.type === 'text');
    const assistantMessage = textContent?.type === 'text' ? textContent.text : 'I apologize, I was unable to generate a response.';
    
    // Store assistant message
    await db.insert(chatMessages).values({
      sessionId,
      role: 'assistant',
      content: assistantMessage,
    });
    
    // Update session timestamp
    await db.update(chatSessions)
      .set({ updatedAt: new Date() })
      .where(eq(chatSessions.id, sessionId));
    
    return {
      message: assistantMessage,
      sessionId,
    };
  } catch (error) {
    console.error('[Portal Bot] Error:', error);
    
    const errorMessage = 'I apologize, but I encountered an error processing your request. Please try again.';
    
    await db.insert(chatMessages).values({
      sessionId,
      role: 'assistant', 
      content: errorMessage,
    });
    
    return {
      message: errorMessage,
      sessionId,
    };
  }
}

export async function deleteSession(sessionId: string): Promise<boolean> {
  try {
    await db.delete(chatMessages).where(eq(chatMessages.sessionId, sessionId));
    await db.delete(chatSessions).where(eq(chatSessions.id, sessionId));
    return true;
  } catch (error) {
    console.error('[Portal Bot] Delete error:', error);
    return false;
  }
}

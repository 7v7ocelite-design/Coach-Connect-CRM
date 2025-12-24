import { knowledgeBase } from './knowledge-base';
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic();

export class AIAssistant {
  
  async answerQuestion(question: string, options?: {
    includeStats?: boolean;
    playerPosition?: string;
    userDivision?: string;
  }): Promise<{
    answer: string;
    sources: { id: string; title: string }[];
    confidence: number;
  }> {
    console.log(`[AIAssistant] Answering: ${question.slice(0, 100)}...`);
    
    const { context, sources } = await knowledgeBase.getRelevantContext(question);
    
    const systemPrompt = `You are an expert college football recruiting advisor for CFB Pipeline. You help high school and college football players navigate the transfer portal, find recruiting opportunities, and understand the college football landscape.

You have access to research documents from the knowledge base that provide data and insights about the transfer portal, coaching changes, and recruiting trends.

Key principles:
- Provide actionable, specific advice
- Reference statistics and data when available
- Be encouraging but realistic about opportunities
- Focus on the player's best interests
- Explain the "why" behind your recommendations

${options?.playerPosition ? `The player's position: ${options.playerPosition}` : ''}
${options?.userDivision ? `The player's current division: ${options.userDivision}` : ''}`;

    const userMessage = context 
      ? `Based on the following research context, answer the question:

RESEARCH CONTEXT:
${context}

QUESTION: ${question}

Provide a helpful, research-backed answer. Reference specific data when relevant.`
      : question;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        system: systemPrompt,
        messages: [{
          role: 'user',
          content: userMessage,
        }],
      });
      
      const answer = response.content[0].type === 'text' ? response.content[0].text : '';
      
      const confidence = context ? 0.85 : 0.65;
      
      return {
        answer,
        sources,
        confidence,
      };
    } catch (error) {
      console.error('[AIAssistant] Error:', error);
      return {
        answer: 'I apologize, but I encountered an error processing your question. Please try again.',
        sources: [],
        confidence: 0,
      };
    }
  }

  async getPortalAdvice(params: {
    currentSchool?: string;
    currentDivision?: string;
    position?: string;
    yearsRemaining?: number;
    goals?: string;
  }): Promise<{
    advice: string;
    considerations: string[];
    sources: { id: string; title: string }[];
  }> {
    const query = `transfer portal advice for ${params.position || 'player'} at ${params.currentDivision || 'D1'} level`;
    const { context, sources } = await knowledgeBase.getRelevantContext(query);
    
    const prompt = `Provide transfer portal advice for a player with these details:
- Position: ${params.position || 'Not specified'}
- Current Division: ${params.currentDivision || 'Not specified'}
- Current School: ${params.currentSchool || 'Not specified'}
- Years of Eligibility Remaining: ${params.yearsRemaining || 'Unknown'}
- Goals: ${params.goals || 'Find best fit'}

${context ? `RESEARCH CONTEXT:\n${context}` : ''}

Provide:
1. Overall advice (2-3 paragraphs)
2. Key considerations as a JSON array

Format your response as:
ADVICE:
[your advice here]

CONSIDERATIONS:
["consideration 1", "consideration 2", ...]`;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 800,
        messages: [{
          role: 'user',
          content: prompt,
        }],
      });
      
      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      
      const adviceMatch = text.match(/ADVICE:\s*([\s\S]*?)(?=CONSIDERATIONS:|$)/);
      const considerationsMatch = text.match(/CONSIDERATIONS:\s*(\[[\s\S]*?\])/);
      
      let considerations: string[] = [];
      if (considerationsMatch) {
        try {
          considerations = JSON.parse(considerationsMatch[1]);
        } catch {
          considerations = ['Consider your academic situation', 'Evaluate playing time opportunities', 'Research coaching stability'];
        }
      }
      
      return {
        advice: adviceMatch ? adviceMatch[1].trim() : text,
        considerations,
        sources,
      };
    } catch (error) {
      console.error('[AIAssistant] Portal advice error:', error);
      return {
        advice: 'Unable to generate advice at this time. Please try again.',
        considerations: [],
        sources: [],
      };
    }
  }

  async analyzeSchoolFit(params: {
    playerPosition: string;
    playerDivision: string;
    targetSchool: string;
    targetDivision?: string;
  }): Promise<{
    analysis: string;
    fitScore: number;
    pros: string[];
    cons: string[];
    sources: { id: string; title: string }[];
  }> {
    const query = `${params.playerDivision} to ${params.targetDivision || 'unknown'} transfer ${params.playerPosition}`;
    const { context, sources } = await knowledgeBase.getRelevantContext(query);
    
    const prompt = `Analyze the fit for a ${params.playerPosition} transferring from ${params.playerDivision} to ${params.targetSchool} (${params.targetDivision || 'unknown division'}).

${context ? `RESEARCH CONTEXT:\n${context}` : ''}

Provide:
1. Brief analysis (1-2 paragraphs)
2. Fit score 1-10
3. Pros as JSON array
4. Cons as JSON array

Format:
ANALYSIS: [text]
SCORE: [number]
PROS: ["pro1", "pro2"]
CONS: ["con1", "con2"]`;

    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 600,
        messages: [{
          role: 'user',
          content: prompt,
        }],
      });
      
      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      
      const analysisMatch = text.match(/ANALYSIS:\s*([\s\S]*?)(?=SCORE:|$)/);
      const scoreMatch = text.match(/SCORE:\s*(\d+)/);
      const prosMatch = text.match(/PROS:\s*(\[[\s\S]*?\])/);
      const consMatch = text.match(/CONS:\s*(\[[\s\S]*?\])/);
      
      return {
        analysis: analysisMatch ? analysisMatch[1].trim() : text,
        fitScore: scoreMatch ? parseInt(scoreMatch[1]) : 5,
        pros: prosMatch ? JSON.parse(prosMatch[1]) : ['Playing time opportunity'],
        cons: consMatch ? JSON.parse(consMatch[1]) : ['Adjustment period'],
        sources,
      };
    } catch (error) {
      console.error('[AIAssistant] School fit error:', error);
      return {
        analysis: 'Unable to analyze fit at this time.',
        fitScore: 5,
        pros: [],
        cons: [],
        sources: [],
      };
    }
  }
}

export const aiAssistant = new AIAssistant();

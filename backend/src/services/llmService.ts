import { JsonOutputParser } from '@langchain/core/output_parsers';
import { PromptTemplate } from '@langchain/core/prompts';
import { ChatGroq } from '@langchain/groq';
import { z } from 'zod';

const FeedbackAnalysisSchema = z.object({
  category:  z.string(),
  priority:  z.enum(['low', 'medium', 'high', 'critical']),
  sentiment: z.enum(['positive', 'neutral', 'negative']),
  team:      z.string(),
});

export type FeedbackAnalysis = z.infer<typeof FeedbackAnalysisSchema>;

const analysisPrompt = PromptTemplate.fromTemplate(`
You are a customer feedback routing assistant.
Analyze the feedback and respond ONLY with valid JSON. No explanation, no markdown.

Name: {name}
Message: {message}

Respond with exactly this JSON:
{{
  "category": "one of: Bug Report, Feature Request, General Inquiry, Billing, Technical Support, Performance, Security, UX/UI, Documentation, Other",
  "priority": "one of: low, medium, high, critical",
  "sentiment": "one of: positive, neutral, negative",
  "team": "one of: Engineering, Product, Sales, Support, Finance, Security, Design, Management"
}}

Priority rules:
- critical: system down, data loss, cannot use product
- high: major feature broken, urgent billing issue
- medium: partial issue, workaround exists
- low: minor issue, suggestion, question
`);

let llm: ChatGroq | null = null;

function getLLM(): ChatGroq {
  if (!llm) {
    if (!process.env.GROQ_API_KEY) throw new Error('GROQ_API_KEY not set in .env!');
    llm = new ChatGroq({
      model: 'llama-3.1-8b-instant',
      apiKey: process.env.GROQ_API_KEY,
      temperature: 0.1,
      maxRetries: 0,
    });
  }
  return llm;
}

export async function analyzeFeedback(name: string, message: string): Promise<FeedbackAnalysis> {
  try {
    const model = getLLM();
    const parser = new JsonOutputParser<FeedbackAnalysis>();
    const chain = analysisPrompt.pipe(model).pipe(parser);

    console.log(`Analyzing feedback from "${name}"...`);
    const result = await chain.invoke({ name, message });
    const validated = FeedbackAnalysisSchema.parse(result);
    console.log('AI result:', validated);
    return validated;

  } catch (error: any) {
    if (error?.status === 429) {
      console.error('Quota exceeded. Wait a minute and try again.');
    } else {
      console.error('AI failed:', error?.message || error);
    }
    return {
      category: 'General Inquiry',
      priority: 'medium',
      sentiment: 'neutral',
      team: 'Support',
    };
  }
}

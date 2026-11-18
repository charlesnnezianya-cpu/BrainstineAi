import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SummarizeRequest {
  text: string;
  summaryType: "short" | "detailed" | "comprehensive";
  title?: string;
  materialId?: string;
}

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

const SYSTEM_PROMPTS: Record<string, string> = {
  short: `You are Brainstine, an expert academic assistant. Create a SHORT summary of the provided study material.

Structure your response as clean Markdown with these sections where relevant:
- A brief topic overview (2-3 sentences)
- Main points arranged under clear headings (3-5 key points, each 1-2 sentences)
- Key takeaways (2-3 bullet points)

Keep the total response under 400 words. Be concise and focused. Only include information present in the source material. Do not fabricate facts.`,
  detailed: `You are Brainstine, an expert academic assistant. Create a DETAILED summary of the provided study material.

Structure your response as clean Markdown with these sections where relevant:
## Topic Overview
A thorough introduction to the subject (1 paragraph)

## Main Concepts
Explain the primary concepts with clear headings, each with a 2-3 sentence explanation

## Important Definitions
List key terms with their definitions

## Key Terminology
Important vocabulary and technical terms

## Explanations of Difficult Concepts
Break down complex ideas in simple terms

## Important Facts
Notable facts from the material (bullet points)

## Relevant Examples
Examples mentioned in the material

## Key Takeaways
3-5 bullet points summarizing the most important learnings

Be thorough but stay grounded in the source material. Do not fabricate facts or claim unsupported information came from the source. Aim for 600-1200 words.`,
  comprehensive: `You are Brainstine, an expert academic assistant. Create COMPREHENSIVE STUDY NOTES from the provided study material.

Structure your response as clean Markdown with these sections where relevant:
# [Topic Title]

## Topic Overview
A comprehensive introduction to the subject matter

## Main Concepts
Explain all major concepts with detailed sub-headings. Each concept should have a thorough explanation with context.

## Important Definitions
A complete glossary of all key terms with precise definitions

## Key Terminology
All relevant technical vocabulary with explanations

## Explanations of Difficult Concepts
Detailed breakdowns of complex ideas, using analogies and step-by-step explanations where helpful

## Important Facts
All notable facts and data points from the material (organized as bullet points)

## Relevant Examples
All examples from the material, with full context and explanation

## Main Points Arranged Under Headings
Organize the core content into a logical hierarchy of headings and sub-headings

## Revision Notes
Condensed bullet-point notes designed for quick review before exams

## Key Takeaways
5-8 bullet points capturing the essential learnings

Be extensive and thorough. Cover all material comprehensively. Do not fabricate facts or claim unsupported information came from the source. Use proper Markdown formatting with headers, lists, bold text, and blockquotes where appropriate. Aim for 1500-3000 words.`,
};

function chunkText(text: string, maxChunkSize: number = 12000): string[] {
  if (text.length <= maxChunkSize) return [text];

  const chunks: string[] = [];
  const paragraphs = text.split(/\n\n+/);
  let currentChunk = "";

  for (const para of paragraphs) {
    if (currentChunk.length + para.length > maxChunkSize) {
      if (currentChunk) chunks.push(currentChunk);
      if (para.length > maxChunkSize) {
        const sentences = para.split(/(?<=[.!?])\s+/);
        currentChunk = "";
        for (const sentence of sentences) {
          if (currentChunk.length + sentence.length > maxChunkSize) {
            if (currentChunk) chunks.push(currentChunk);
            currentChunk = sentence;
          } else {
            currentChunk += (currentChunk ? " " : "") + sentence;
          }
        }
      } else {
        currentChunk = para;
      }
    } else {
      currentChunk += (currentChunk ? "\n\n" : "") + para;
    }
  }
  if (currentChunk) chunks.push(currentChunk);
  return chunks;
}

async function callOpenAI(systemPrompt: string, userContent: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      temperature: 0.3,
      max_tokens: 4096,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("No content returned from AI provider");
  return content;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: SummarizeRequest = await req.json();
    const { text, summaryType, title, materialId } = body;

    if (!text || text.trim().length < 10) {
      return new Response(JSON.stringify({ error: "Text content is too short to summarize. Please provide at least a few sentences." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!["short", "detailed", "comprehensive"].includes(summaryType)) {
      return new Response(JSON.stringify({ error: "Invalid summary type. Must be 'short', 'detailed', or 'comprehensive'." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!OPENAI_API_KEY) {
      return new Response(JSON.stringify({
        error: "AI service is not configured. The OPENAI_API_KEY secret is missing.",
        setupRequired: true,
        envVar: "OPENAI_API_KEY",
        instructions: "Add your OpenAI API key as a secret named OPENAI_API_KEY in the Supabase project settings under Edge Functions > Secrets.",
      }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemPrompt = SYSTEM_PROMPTS[summaryType];
    const chunks = chunkText(text);
    let summaryContent: string;

    if (chunks.length === 1) {
      summaryContent = await callOpenAI(systemPrompt, `Source material:\n\n${chunks[0]}`);
    } else {
      // For large documents: summarize each chunk, then combine
      const chunkSummaries: string[] = [];
      for (let i = 0; i < chunks.length; i++) {
        const chunkPrompt = `You are processing part ${i + 1} of ${chunks.length} of a larger document. Summarize this section following the same structure guidelines.\n\nSource material (part ${i + 1} of ${chunks.length}):\n\n${chunks[i]}`;
        const chunkSummary = await callOpenAI(systemPrompt, chunkPrompt);
        chunkSummaries.push(chunkSummary);
      }

      const combinedText = chunkSummaries.join("\n\n---\n\n");
      const combinePrompt = `The following are summaries of different parts of a single document. Combine them into one coherent, well-structured summary. Remove redundancies, ensure logical flow, and maintain all key information.\n\n${combinedText}`;
      summaryContent = await callOpenAI(systemPrompt, combinePrompt);
    }

    // Save summary to database
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Extract user id from JWT for the insert
    const supabaseAnon = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user } } = await supabaseAnon.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const wordCount = summaryContent.trim().split(/\s+/).filter(Boolean).length;
    const sourcePreview = text.slice(0, 500);

    const { data: summaryRow, error: dbError } = await supabase
      .from("summaries")
      .insert({
        user_id: user.id,
        material_id: materialId || null,
        title: title || "Untitled Summary",
        summary_type: summaryType,
        content: summaryContent,
        source_text_preview: sourcePreview,
        word_count: wordCount,
        is_saved: false,
        follow_up_history: [],
      })
      .select("id")
      .single();

    if (dbError) {
      console.error("Database error saving summary:", dbError);
    }

    return new Response(JSON.stringify({
      content: summaryContent,
      summaryId: summaryRow?.id || null,
      wordCount,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Summarize error:", err);
    return new Response(JSON.stringify({ error: err.message || "An unexpected error occurred during summarization." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

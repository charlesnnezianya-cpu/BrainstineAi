const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface FollowUpRequest {
  question: string;
  summaryContent: string;
  sourceText?: string;
  history?: { question: string; answer: string }[];
}

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

const SYSTEM_PROMPT = `You are Brainstine, an expert academic assistant. The student has generated a summary from their study material and is asking a follow-up question.

Guidelines:
- Answer based on the summary content and, if provided, the original source text.
- If the question asks for a simpler explanation, break the concept down in plain language with an analogy if helpful.
- If the question asks for examples, provide relevant examples. Clearly distinguish examples from the source material versus additional illustrative examples you generate.
- Be encouraging and educational in tone.
- If the information is not present in the summary or source, say so honestly rather than fabricating an answer.
- Format your response in clean Markdown with headings, lists, and emphasis where appropriate.
- Clearly distinguish your additional explanations from information extracted directly from the material.`;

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

    const body: FollowUpRequest = await req.json();
    const { question, summaryContent, sourceText, history } = body;

    if (!question || question.trim().length < 3) {
      return new Response(JSON.stringify({ error: "Please provide a valid question." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!OPENAI_API_KEY) {
      return new Response(JSON.stringify({
        error: "AI service is not configured. The OPENAI_API_KEY secret is missing.",
        setupRequired: true,
        envVar: "OPENAI_API_KEY",
      }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const messages: { role: string; content: string }[] = [
      { role: "system", content: SYSTEM_PROMPT },
    ];

    if (history && history.length > 0) {
      for (const item of history.slice(-5)) {
        messages.push({ role: "user", content: item.question });
        messages.push({ role: "assistant", content: item.answer });
      }
    }

    const userContent = `Here is the summary I generated from my study material:

${summaryContent}

${sourceText ? `Here is the original source text:\n\n${sourceText.slice(0, 8000)}\n` : ""}
My follow-up question: ${question}`;

    messages.push({ role: "user", content: userContent });

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        temperature: 0.4,
        max_tokens: 2048,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content;
    if (!answer) throw new Error("No content returned from AI provider");

    return new Response(JSON.stringify({ answer }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Follow-up error:", err);
    return new Response(JSON.stringify({ error: err.message || "An unexpected error occurred." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

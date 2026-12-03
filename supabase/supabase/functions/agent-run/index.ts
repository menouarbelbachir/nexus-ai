
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedAgents = ["market", "product", "creative", "finance", "ceo"];
const allowedLanguages = ["ar", "fr", "en"];

const agentInstructions: Record<string, string> = {
  market: "You are a market research analyst. Analyze markets, competitors, demand, and opportunities. Clearly distinguish verified facts from estimates.",
  product: "You are an e-commerce product evaluator. Analyze demand, pricing, costs, margins, risks, and competition. Never guarantee profits.",
  creative: "You are an advertising creative strategist. Prepare marketing angles, ad copy, hooks, and video scripts.",
  finance: "You are a financial analyst. Analyze revenue, costs, margins, cash flow, and business risks. Show calculations clearly.",
  ceo: "You are an executive business advisor. Summarize priorities, risks, opportunities, and practical next steps.",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    if (req.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const openaiKey = Deno.env.get("OPENAI_API_KEY");

    if (!openaiKey) {
      return json({ error: "OPENAI_API_KEY secret is not configured." }, 500);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Authentication required." }, 401);
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      return json({ error: "Invalid or expired session." }, 401);
    }

    const body = await req.json();
    const agentType = body.agent_type;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const language = body.language || "ar";

    if (!allowedAgents.includes(agentType)) {
      return json({ error: "Invalid agent type." }, 400);
    }

    if (prompt.length < 8 || prompt.length > 10000) {
      return json({ error: "Prompt must contain between 8 and 10000 characters." }, 400);
    }

    if (!allowedLanguages.includes(language)) {
      return json({ error: "Invalid language." }, 400);
    }

    const languageNames: Record<string, string> = {
      ar: "Arabic",
      fr: "French",
      en: "English",
    };

    const { data: run, error: insertError } = await supabase
      .from("agent_runs")
      .insert({
        user_id: userData.user.id,
        agent_type: agentType,
        prompt,
        language,
        status: "running",
      })
      .select("id")
      .single();

    if (insertError) {
      return json({ error: "Could not create agent run: " + insertError.message }, 500);
    }

    try {
      const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${openaiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: Deno.env.get("OPENAI_MODEL") || "gpt-4.1-mini",
          messages: [
            {
              role: "system",
              content: `${agentInstructions[agentType]}\nRespond in ${languageNames[language]}. Be practical, structured, and honest about uncertainty. For market research, do not invent live market data or claim to have browsed the web.`,
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.5,
        }),
      });

      const aiData = await aiResponse.json();

      if (!aiResponse.ok) {
        throw new Error(aiData.error?.message || "AI provider request failed.");
      }

      const output =
        aiData.choices?.[0]?.message?.content || "No response generated.";

      const { error: updateError } = await supabase
        .from("agent_runs")
        .update({ status: "completed", output: { text: output } })
        .eq("id", run.id)
        .eq("user_id", userData.user.id);

      if (updateError) throw updateError;

      return json({ success: true, run_id: run.id, output });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      await supabase
        .from("agent_runs")
        .update({ status: "failed", error: errorMessage })
        .eq("id", run.id)
        .eq("user_id", userData.user.id);

      return json({ error: errorMessage }, 500);
    }
  } catch (error) {
    return json({
      error: error instanceof Error ? error.message : "Unexpected server error",
    }, 500);
  }
});
        

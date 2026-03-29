import { serve } from "bun";

const PORT = 3005;

serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    
    // CORS headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, Cookie",
      "Access-Control-Allow-Credentials": "true",
    };
    
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    
    if (url.pathname === "/health") {
      return Response.json({ status: "ok", service: "chat-api" });
    }
    
    if (url.pathname === "/chat" && req.method === "POST") {
      try {
        const body = await req.json();
        console.log("[Chat API] Request:", body?.model);
        
        // Forward to Next.js API
        const response = await fetch("http://localhost:3000/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        });
        
        // Stream the response back
        if (response.body) {
          return new Response(response.body, {
            headers: {
              ...corsHeaders,
              "Content-Type": "text/event-stream",
              "Cache-Control": "no-cache",
              "Connection": "keep-alive",
            },
          });
        }
        
        return Response.json({ error: "No response body" }, { status: 500, headers: corsHeaders });
      } catch (e) {
        console.error("[Chat API] Error:", e);
        return Response.json({ error: String(e) }, { status: 500, headers: corsHeaders });
      }
    }
    
    return Response.json({ error: "Not found" }, { status: 404, headers: corsHeaders });
  },
});

console.log(`[Chat API] Service running on port ${PORT}`);

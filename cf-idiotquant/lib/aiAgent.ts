const AI_AGENT_UA = /ChatGPT-User|ChatGPT Agent|OAI-Operator|Operator\/|Pickle|Dots\/|Claude-User|Claude-Web|Perplexity-User|Manus|HeadlessChrome/i;

export function isAiAgentRequest(headers: Headers): boolean {
    if (headers.has("signature-agent")) return true;
    return AI_AGENT_UA.test(headers.get("user-agent") ?? "");
}

// 사용자 계정을 넘겨받아 대신 움직이는 AI 에이전트(피클, 닷츠, ChatGPT agent 등)를 가려낸다.
// 사람 브라우저와 똑같이 위장하면 여기서는 못 잡는다. 이 판정은 스스로 이름을 밝히거나
// 서명하거나 헤드리스로 도는 요청만 막는다. 검색엔진 크롤러는 일부러 건드리지 않는다.
const AI_AGENT_UA = /ChatGPT-User|ChatGPT Agent|OAI-Operator|Operator\/|Pickle|Dots\/|Claude-User|Claude-Web|Perplexity-User|Manus|HeadlessChrome/i;

export function isAiAgentRequest(headers: Headers): boolean {
    if (headers.has("signature-agent")) return true;
    return AI_AGENT_UA.test(headers.get("user-agent") ?? "");
}

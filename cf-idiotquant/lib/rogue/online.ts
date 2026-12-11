/** PeerJS의 종료된 기본 TURN 서비스 대신 서버에서 발급한 단기 인증을 쓴다. */
import { tr } from "@/lib/rogue/i18n";

export const DIRECT_ICE_SERVERS: RTCIceServer[] = [
    { urls: "stun:stun.cloudflare.com:3478" },
    { urls: "stun:stun.l.google.com:19302" },
];

export async function loadOnlineConfig(): Promise<{ config: RTCConfiguration; relay: boolean }> {
    try {
        const response = await fetch("/api/public/games/ice", {
            method: "POST", cache: "no-store", signal: AbortSignal.timeout(5000),
        });
        if (response.ok) {
            const data = await response.json();
            if (Array.isArray(data.iceServers) && data.iceServers.length) {
                return { config: { iceServers: data.iceServers }, relay: data.relay === true };
            }
        }
    } catch { /* 중계 설정 요청 실패가 같은 망의 직접 연결까지 막지는 않는다. */ }
    return { config: { iceServers: DIRECT_ICE_SERVERS }, relay: false };
}

export function onlineErrorMessage(type: string, relay: boolean): string {
    if (type === "peer-unavailable") return tr("rogueOnline.onlineErrorMessage.m1");
    if (type === "browser-incompatible") return tr("rogueOnline.onlineErrorMessage.m2");
    if (type === "unavailable-id") return tr("rogueOnline.onlineErrorMessage.m3");
    if (type === "room-timeout") return tr("rogueOnline.onlineErrorMessage.m4");
    if (type === "webrtc") return relay
        ? tr("rogueOnline.onlineErrorMessage.m5")
        : tr("rogueOnline.onlineErrorMessage.m6");
    return tr("rogueOnline.onlineErrorMessage.m7");
}

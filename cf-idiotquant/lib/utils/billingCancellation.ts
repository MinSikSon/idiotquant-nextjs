import { koTranslate, type Translate } from "@/lib/utils/libText";

// 문구는 사전 utilsText.* 에 있다. 화면은 useTranslations("utilsText") 를 마지막 인자로 넘기고, 넘기지 않으면 한국어다.
const ko = koTranslate("utilsText");
export type CancellationStatus = "pending" | "approved" | "rejected";

/** 한국어 원문. 화면 언어로는 cancellationText(status, t) 를 쓴다. */
export const cancellationText = (status: CancellationStatus, t: Translate = ko) => t(`billingCancellation.${status}`);

export const cancellationLabel: Record<CancellationStatus, string> = {
    pending: cancellationText("pending"),
    approved: cancellationText("approved"),
    rejected: cancellationText("rejected"),
};

export type Cancellation = {
    status: CancellationStatus;
    reason: string | null;
    requestedAt: string;
    resolvedAt: string | null;
};

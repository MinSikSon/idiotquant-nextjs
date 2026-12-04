import { redirect } from "next/navigation";

// 메일 신청은 홈에서 받는다. 예전 링크로 들어와도 같은 화면으로 보낸다.
export default function MailingOnboardingPage() {
    redirect("/");
}

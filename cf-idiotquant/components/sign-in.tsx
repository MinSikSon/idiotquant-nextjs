"use client"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"

export default function KakaoSignin() {
    const t = useTranslations("common.auth")
    return (
        <button
            onClick={() => signIn("kakao", { redirectTo: "/" })}
            className="bg-[#FEE500] text-[#191919] px-4 py-2 rounded-md font-bold"
        >
            {t("kakaoSignIn")}
        </button>
    )
}
"use server"

import { signIn } from "../auth";
import { AuthError } from "next-auth";
import { getTranslations } from "next-intl/server";

export async function googleAuthenticate(
    prevState: string | undefined,
    formData: FormData,
) {
    try {
        await signIn('google');
    } catch (error) {
        if (error instanceof AuthError) {
            return (await getTranslations('login'))('googleFailed')
        }
        throw error;
    }
}
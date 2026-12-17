"use client"

const DEBUG = false;

export function escapeSpecialCharacters(url: any) {
    const specialCharacters = /[!#$%&'()*+,/:;=?@[\]<>\\^`{|}~.]/g;

    return url.replace(specialCharacters, (match: any) => '\\' + match);
}

export const registerCookie = (key: string, value: string) => {
    document.cookie = `${key}=${value}; path=/; expires=Fri, 31 Dec 2025 23:59:59 GMT`;
}

export const clearCookie = (key: string) => {
    document.cookie = `${key}=; path=/; expires=Fri, 31 Dec 2025 23:59:59 GMT`;
}

export const getCookie = (name: string) => {
    if (DEBUG) console.log(`[getCookie] name:`, name);
    if (DEBUG) console.log(`[getCookie] document.cookie:`, document.cookie);
    const cookie = document.cookie
        .split("; ")
        .find((row) => row.startsWith(name + "="))
        ?.split("=")[1];

    if (undefined == cookie) {
        return "";
    }

    return cookie;
};

export const isValidCookie = (name: string) => {
    const cookie = getCookie(name);
    if (undefined == cookie) {
        return false;
    }

    if ("\"\"" == cookie) {
        return false;
    }

    if ("" == cookie) {
        return false;
    }

    return true;
};

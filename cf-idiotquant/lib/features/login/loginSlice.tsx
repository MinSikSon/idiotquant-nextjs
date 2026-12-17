import { PayloadAction } from "@reduxjs/toolkit";
import { createAppSlice } from "@/lib/createAppSlice";
import { postKakaoMessage, setLoginStatus, setLogoutStatus } from "./loginAPI";

interface KakaoMessageResponse {
    state: "init"
    | "pending" | "fulfilled" | "rejected"
    ;
    msg: any;
}

interface KakaoMessageContentLink {
    web_url: string;
    mobile_web_url: string;
    android_execution_params: string;
    ios_execution_params: string;
}
interface KakaoMessageContent {
    title: string;
    image_url: string;
    image_width: number;
    image_height: number;
    description: string;
    link: KakaoMessageContentLink;
}

interface KakaoMessageItemContentItem {
    item: string;
    item_op: string;
}
interface KakaoMessageItemContent {
    profile_text: string;
    profile_image_url: string;
    title_image_url: string;
    title_image_text: string;
    title_image_category: string;
    items: KakaoMessageItemContentItem[];
    sum: string;
    sum_op: string;
}
interface KakaoMessageSocial {
    like_count: number;
    comment_count: number;
    shared_count: number;
    view_count: number;
    subscriber_count: number;
}

interface KakaoMessageButton {
    title: string;
    link: {
        web_url?: string;
        mobile_web_url?: string;
        android_execution_params?: string;
        ios_execution_params?: string;
    }
}

export interface KakaoMessage {
    object_type: "feed";
    content: KakaoMessageContent;
    item_content: KakaoMessageItemContent;
    social?: KakaoMessageSocial;
    buttons: KakaoMessageButton[];
}

interface LoginInfo {
    state: "init"
    | "pending"
    | "get-rejected"
    | "loading" | "loaded" | "rejected"
    | "kakao"
    | "cf"
    | "cf-login"
    | "cf-need-retry"
    | "cf-logout";
    kakaoAuthCode: string;
    kakaoMessageResponse: KakaoMessageResponse;
}

const initialState: LoginInfo = {
    state: "init",
    kakaoAuthCode: "",
    kakaoMessageResponse: {
        state: "init",
        msg: ""
    }
}

export const loginSlice = createAppSlice({
    name: "login",
    initialState,
    reducers: (create) => ({
        setLoading: create.reducer((state) => {
            state.state = "loading";
        }),
        setCloudFlareLoginStatus: create.asyncThunk(
            async () => {
                return await setLoginStatus();
            },
            {
                pending: (state) => {
                    console.log(`[setCloudFlareLoginStatus] pending`);
                    state.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[setCloudFlareLoginStatus] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    const msg = action.payload.msg;
                    if ("need kakao login" == msg) {
                        state.state = "cf-need-retry";
                    }
                    else {
                        state.state = "cf-login";
                    }
                },
                rejected: (state) => {
                    console.log(`[setCloudFlareLoginStatus] rejected`);
                    state.state = "rejected"
                }
            }
        ),
        setCloudFlareLogoutStatus: create.asyncThunk(
            async () => {
                return await setLogoutStatus();
            },
            {
                pending: (state) => {
                    console.log(`[setCloudFlareLogoutStatus] pending`);
                    state.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[setCloudFlareLogoutStatus] fulfilled`, `typeof action.payload:`, typeof action.payload, `action.payload:`, action.payload);
                    state.state = "cf-logout";
                },
                rejected: (state) => {
                    console.log(`[setCloudFlareLogoutStatus] rejected`);
                    state.state = "rejected"
                }
            }
        ),
        setKakaoMessage: create.asyncThunk(
            async (kakaoMessage: KakaoMessage) => {
                return await postKakaoMessage(kakaoMessage);
            },
            {
                pending: (state) => {
                    console.log(`[postKakaoMessage] pending`);
                    state.kakaoMessageResponse.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[postKakaoMessage] fulfilled`, `typeof action.payload:`, typeof action.payload, `action.payload:`, action.payload);
                    state.kakaoMessageResponse = { ...state.kakaoMessageResponse, state: "fulfilled", msg: action.payload }
                },
                rejected: (state) => {
                    console.log(`[postKakaoMessage] rejected`);
                    state.kakaoMessageResponse.state = "rejected"
                }
            }
        ),
    }),
    selectors: {
        selectKakaoAuthCode: (state) => state.kakaoAuthCode,
        selectLoginState: (state) => state.state,
    }
});

export const { setCloudFlareLoginStatus, setKakaoMessage } = loginSlice.actions;
export const { selectKakaoAuthCode, selectLoginState } = loginSlice.selectors;

import { PayloadAction } from "@reduxjs/toolkit";
import { createAppSlice } from "@/lib/createAppSlice";
import { getStarredStocks, getUserInfo, setStarredStocks, setUserInfo } from "./cloudflareAPI";

export interface UserInfo {
    state: "init"
    | "pending" | "fulfilled" | "rejected" | "updating" | "updated" | "update-rejected"
    ;
    nickname: string;
    email?: string;
    avatarUrl?: string;
    joinedAt: number;
    lastLoginAt: number;
    desc: string;
    point: number;
}

export interface StarredStock {
    name: string;
    date: string;
    isFavorite: boolean;
}
export interface StarredStocks {
    state: "init"
    | "pending" | "fulfilled" | "rejected" | "updating" | "updated" | "update-rejected"
    ;
    starredStock: StarredStock[];
}

interface cloudflareInfo {
    state: "init"
    | "pending" | "fulfilled" | "rejected" | "updating" | "updated" | "update-rejected"
    ;
    userInfo: UserInfo;
    starredStocks: StarredStocks;
}

const initialState: cloudflareInfo = {
    state: "init",
    userInfo: {
        state: "init",
        nickname: "",
        joinedAt: 0,
        lastLoginAt: 0,
        desc: "",
        point: 0
    },
    starredStocks: {
        state: "init",
        starredStock: []
    }
}

export const cloudflareSlice = createAppSlice({
    name: "cloudflare",
    initialState,
    reducers: (create) => ({
        getCloudFlareUserInfo: create.asyncThunk(
            async () => {
                return await getUserInfo();
            },
            {
                pending: (state) => {
                    state.userInfo.state = "pending";
                },
                fulfilled: (state, action) => {
                    state.userInfo = action.payload;
                    state.userInfo.state = "fulfilled";
                },
                rejected: (state) => {
                    state.userInfo.state = "rejected";
                }
            }
        ),
        setCloudFlareUserInfo: create.asyncThunk(
            async (userInfo: UserInfo) => {
                return await setUserInfo(userInfo);
            },
            {
                pending: (state) => {
                    state.userInfo.state = "updating"
                },
                fulfilled: (state, action) => {
                    state.userInfo.state = "updated";
                },
                rejected: (state) => {
                    state.userInfo.state = "update-rejected"
                }
            }
        ),
        getCloudFlareStarredStocks: create.asyncThunk(
            async () => {
                return await getStarredStocks();
            },
            {
                pending: (state) => {
                    state.starredStocks.state = "pending";
                },
                fulfilled: (state, action) => {
                    if (action.payload.msg && "need kakao login" == action.payload.msg) {
                        state.starredStocks.state = "rejected";
                    }
                    else {
                        state.starredStocks = { ...state.starredStocks, state: "fulfilled", starredStock: action.payload };
                    }
                },
                rejected: (state) => {
                    state.starredStocks.state = "rejected";
                }
            }
        ),
        setCloudFlareStarredStocks: create.asyncThunk(
            async ({ starredStocks }: { starredStocks: StarredStock[] }) => {
                return await setStarredStocks(starredStocks);
            },
            {
                pending: (state) => {
                    state.starredStocks.state = "pending"
                },
                fulfilled: (state, action) => {
                    if (action.payload.msg && "need kakao login" == action.payload.msg) {
                        state.starredStocks.state = "rejected";
                    }
                    else {
                        state.starredStocks = { ...state.starredStocks, state: "fulfilled", starredStock: action.payload };
                    }
                },
                rejected: (state) => {
                    state.starredStocks.state = "rejected"
                }
            }
        ),
    }),
    selectors: {
        selectCloudflareUserInfo: (state) => state.userInfo,
        selectCloudflareStarredStocks: (state) => state.starredStocks,
    }
});

export const { setCloudFlareUserInfo, getCloudFlareUserInfo, setCloudFlareStarredStocks, getCloudFlareStarredStocks } = cloudflareSlice.actions;
export const { selectCloudflareUserInfo, selectCloudflareStarredStocks } = cloudflareSlice.selectors;

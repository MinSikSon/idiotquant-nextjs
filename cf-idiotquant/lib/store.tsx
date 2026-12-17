import { Action, configureStore, ThunkAction } from "@reduxjs/toolkit"
import { reducerRegistry } from "./reducerRegistry";

const rootReducer: any = reducerRegistry;

export type RootState = ReturnType<typeof rootReducer>;

export const makeStore = () => {
    return configureStore({
        reducer: rootReducer,
    });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
export type AppThunk<ThunkReturnType = void> = ThunkAction<
    ThunkReturnType,
    RootState,
    unknown,
    Action
>;
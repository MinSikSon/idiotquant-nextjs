import { NextResponse } from "next/server";

// 💡 중요: Cloudflare에서 실행하려면 Edge Runtime을 반드시 명시해야 합니다.
export const runtime = "edge";

export async function GET(req: Request) {
    try {
        const { env } = (req as any).context;
        const db = env.db;

        if (!db) {
            return NextResponse.json({ error: "DB binding not found" }, { status: 500 });
        }

        const { results } = await db.prepare("SELECT * FROM users LIMIT 10").all();

        return NextResponse.json({
            message: "D1 connection success!",
            data: results
        });

    } catch (error: any) {
        console.error("D1 Error:", error);
        return NextResponse.json({
            error: "Internal Server Error",
            details: error.message
        }, { status: 500 });
    }
}
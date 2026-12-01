import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { User } from "@/models/User";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  try {
    if (!isMongoConfigured()) {
      const users = getDemoStore().users.map((u) => ({
        _id: u._id,
        name: u.name,
        role: u.role,
      }));
      return NextResponse.json({ users }, { headers: CORS_HEADERS });
    }

    await connectToDatabase();
    const users = await User.find({}, { name: 1, role: 1 })
      .sort({ name: 1 })
      .lean();

    return NextResponse.json(
      {
        users: users.map((u) => ({
          _id: u._id.toString(),
          name: u.name,
          role: u.role,
        })),
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("Widget users error:", error);
    return NextResponse.json(
      { error: "Failed to load team members." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

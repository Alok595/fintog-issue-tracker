import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { Company } from "@/models/Company";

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
      const companies = getDemoStore().companies.map((c) => ({
        _id: c._id,
        name: c.name,
      }));
      return NextResponse.json({ companies }, { headers: CORS_HEADERS });
    }

    await connectToDatabase();
    let companies = await Company.find({}).sort({ createdAt: 1 }).lean();
    if (companies.length === 0) {
      const defaultComp = await Company.create({
        name: "Fintog",
        createdBy: "system",
      });
      companies = [defaultComp.toObject()];
    }

    return NextResponse.json(
      {
        companies: companies.map((c) => ({
          _id: c._id.toString(),
          name: c.name,
        })),
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("Widget companies error:", error);
    return NextResponse.json(
      { error: "Failed to load companies." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

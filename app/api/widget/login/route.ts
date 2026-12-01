import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { User } from "@/models/User";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const email = body.email?.toLowerCase().trim();
    const password = body.password;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (!isMongoConfigured()) {
      const demoUser = getDemoStore().users.find((u) => u.email === email);
      if (!demoUser || demoUser.password !== password) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        {
          user: {
            _id: demoUser._id,
            name: demoUser.name,
            email: demoUser.email,
            role: demoUser.role,
          },
        },
        { headers: CORS_HEADERS }
      );
    }

    await connectToDatabase();
    let user = await User.findOne({ email }).lean();

    if (!user && email === "fintog@gmail.com" && password === "fintog@") {
      const passwordHash = await bcrypt.hash("fintog@", 10);
      const created = await User.create({
        name: "Fintog Admin",
        email: "fintog@gmail.com",
        passwordHash,
        role: "sir",
      });
      user = created.toObject();
    }

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: CORS_HEADERS }
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(
      {
        user: {
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("Widget login error:", error);
    return NextResponse.json(
      { error: "Login failed." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

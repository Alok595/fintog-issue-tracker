import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import {
  addDemoUser,
  getDemoStore,
  isMongoConfigured,
} from "@/lib/demo-store";
import { User, type UserRole } from "@/models/User";

const ALLOWED_ROLES: UserRole[] = ["developer", "sir", "tester"];

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
    };

    const name = body.name?.trim();
    const email = body.email?.toLowerCase().trim();
    const password = body.password;
    const role: UserRole =
      body.role && ALLOWED_ROLES.includes(body.role) ? body.role : "developer";

    if (!name || !email || !password || password.length < 4) {
      return NextResponse.json(
        { error: "Name, email, and a password (min 4 chars) are required." },
        { status: 400 }
      );
    }

    if (!isMongoConfigured()) {
      const store = getDemoStore();
      if (store.users.some((u) => u.email === email)) {
        return NextResponse.json(
          { error: "An account with this email already exists." },
          { status: 409 }
        );
      }
      const created = addDemoUser(name, email, password, role);
      return NextResponse.json(
        {
          id: created._id,
          name: created.name,
          email: created.email,
          role: created.role,
        },
        { status: 201 }
      );
    }

    await connectToDatabase();

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name,
      email,
      passwordHash,
      role,
    });

    return NextResponse.json(
      {
        id: created._id.toString(),
        name: created.name,
        email: created.email,
        role: created.role,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Failed to register user." },
      { status: 500 }
    );
  }
}

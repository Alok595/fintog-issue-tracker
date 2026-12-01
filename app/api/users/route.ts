import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import {
  addDemoUser,
  getDemoStore,
  isMongoConfigured,
} from "@/lib/demo-store";
import { User, type UserRole } from "@/models/User";

const ALLOWED_ROLES: UserRole[] = ["developer", "sir", "tester"];

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isMongoConfigured()) {
    const users = getDemoStore().users.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
    }));
    return NextResponse.json({ users });
  }

  await connectToDatabase();
  const users = await User.find({}, { passwordHash: 0 })
    .sort({ name: 1 })
    .lean();

  return NextResponse.json({
    users: users.map((u) => ({
      _id: u._id.toString(),
      name: u.name,
      email: u.email,
      role: u.role,
    })),
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "sir") {
    return NextResponse.json(
      { error: "Only Sir / Admin can create team accounts." },
      { status: 403 }
    );
  }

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
        { error: "Name, email, and password (min 4 chars) are required." },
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
          user: {
            _id: created._id,
            name: created.name,
            email: created.email,
            role: created.role,
          },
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
    const created = await User.create({ name, email, passwordHash, role });

    return NextResponse.json(
      {
        user: {
          _id: created._id.toString(),
          name: created.name,
          email: created.email,
          role: created.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json(
      { error: "Failed to create team member." },
      { status: 500 }
    );
  }
}

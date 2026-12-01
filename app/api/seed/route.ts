import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { User, type UserRole } from "@/models/User";

const DEMO_USERS: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}[] = [
  {
    name: "Alok",
    email: "alok@managetwp.test",
    password: "test1234",
    role: "developer",
  },
  {
    name: "Dev 2",
    email: "dev2@managetwp.test",
    password: "test1234",
    role: "developer",
  },
  {
    name: "Sir",
    email: "sir@managetwp.test",
    password: "test1234",
    role: "sir",
  },
  {
    name: "Tester",
    email: "tester@managetwp.test",
    password: "test1234",
    role: "tester",
  },
];

export async function POST() {
  try {
    if (!isMongoConfigured()) {
      const store = getDemoStore();
      return NextResponse.json({
        ok: true,
        mode: "demo",
        users: store.users.map(({ name, email, role }) => ({
          name,
          email,
          role,
        })),
      });
    }

    await connectToDatabase();
    const passwordHash = await bcrypt.hash("test1234", 10);

    for (const demo of DEMO_USERS) {
      await User.updateOne(
        { email: demo.email },
        {
          $setOnInsert: {
            name: demo.name,
            email: demo.email,
            passwordHash,
            role: demo.role,
          },
        },
        { upsert: true }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: "mongodb",
      users: DEMO_USERS.map(({ name, email, role }) => ({ name, email, role })),
    });
  } catch (error) {
    console.error("Seed error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to seed demo users.",
      },
      { status: 500 }
    );
  }
}

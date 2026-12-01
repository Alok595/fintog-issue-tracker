import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { User, type UserRole } from "@/models/User";

const ALLOWED_ROLES: UserRole[] = ["developer", "sir", "tester"];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "sir") {
    return NextResponse.json(
      { error: "Only Sir / Admin can update roles." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      role?: UserRole;
      password?: string;
    };

    if (body.role && !ALLOWED_ROLES.includes(body.role)) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }

    if (!isMongoConfigured()) {
      const user = getDemoStore().users.find((u) => u._id === id);
      if (!user) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      if (body.role) user.role = body.role;
      if (body.password && body.password.length >= 4) {
        user.password = body.password;
      }
      return NextResponse.json({
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }

    await connectToDatabase();
    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (body.role) user.role = body.role;
    if (body.password && body.password.length >= 4) {
      user.passwordHash = await bcrypt.hash(body.password, 10);
    }

    await user.save();

    return NextResponse.json({
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { error: "Failed to update user." },
      { status: 500 }
    );
  }
}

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
      { error: "Only Sir / Admin can update team members." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      role?: UserRole;
      password?: string;
    };

    if (body.role && !ALLOWED_ROLES.includes(body.role)) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }

    const nextName = body.name?.trim();
    const nextEmail = body.email?.toLowerCase().trim();

    if (!isMongoConfigured()) {
      const store = getDemoStore();
      const user = store.users.find((u) => u._id === id);
      if (!user) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      if (nextName) user.name = nextName;
      if (nextEmail) user.email = nextEmail;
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

    if (nextName) user.name = nextName;
    if (nextEmail) user.email = nextEmail;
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

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "sir") {
    return NextResponse.json(
      { error: "Only Sir / Admin can delete team members." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (id === session.user.id) {
    return NextResponse.json(
      { error: "You cannot delete your own account." },
      { status: 400 }
    );
  }

  try {
    if (!isMongoConfigured()) {
      const store = getDemoStore();
      const idx = store.users.findIndex((u) => u._id === id);
      if (idx === -1) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      if (store.users[idx].email === "fintog@gmail.com") {
        return NextResponse.json(
          { error: "Cannot delete the main admin account." },
          { status: 400 }
        );
      }
      store.users.splice(idx, 1);
      return NextResponse.json({ ok: true });
    }

    await connectToDatabase();
    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (user.email === "fintog@gmail.com") {
      return NextResponse.json(
        { error: "Cannot delete the main admin account." },
        { status: 400 }
      );
    }
    await User.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { error: "Failed to delete user." },
      { status: 500 }
    );
  }
}

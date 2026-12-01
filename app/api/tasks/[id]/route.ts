import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { Task } from "@/models/Task";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const actorId = session.user.id;
  const actorName = session.user.name || "Team Member";

  try {
    const body = (await req.json()) as { description?: string };
    const description = body.description?.trim();
    if (!description) {
      return NextResponse.json(
        { error: "Description is required." },
        { status: 400 }
      );
    }

    if (!isMongoConfigured()) {
      const task = getDemoStore().tasks.find((t) => t._id === id);
      if (!task) {
        return NextResponse.json({ error: "Task not found." }, { status: 404 });
      }
      const nowIso = new Date().toISOString();
      task.description = description;
      task.updatedAt = nowIso;
      task.history.push({
        action: "Edited Description",
        actorId,
        actorName,
        note: description,
        timestamp: nowIso,
      });
      return NextResponse.json({ task });
    }

    await connectToDatabase();
    const task = await Task.findById(id);
    if (!task) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    task.description = description;
    task.history.push({
      action: "Edited Description",
      actorId,
      actorName,
      note: description,
      timestamp: new Date(),
    });
    await task.save();

    return NextResponse.json({ task });
  } catch (error) {
    console.error("Update task error:", error);
    return NextResponse.json(
      { error: "Failed to update task." },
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
  if (session.user.role !== "sir" && session.user.role !== "tester") {
    return NextResponse.json(
      { error: "Only Admin (Sir) or Tester can delete issues." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    if (!isMongoConfigured()) {
      const store = getDemoStore();
      const idx = store.tasks.findIndex((t) => t._id === id);
      if (idx === -1) {
        return NextResponse.json({ error: "Task not found." }, { status: 404 });
      }
      store.tasks.splice(idx, 1);
      return NextResponse.json({ ok: true });
    }

    await connectToDatabase();
    const deleted = await Task.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete task error:", error);
    return NextResponse.json(
      { error: "Failed to delete task." },
      { status: 500 }
    );
  }
}

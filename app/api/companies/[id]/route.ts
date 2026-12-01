import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { Company } from "@/models/Company";
import { Task } from "@/models/Task";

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
      { error: "Only Sir / Admin can edit companies." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    const body = (await req.json()) as { name?: string };
    const name = body.name?.trim();
    if (!name) {
      return NextResponse.json(
        { error: "Company name is required." },
        { status: 400 }
      );
    }

    if (!isMongoConfigured()) {
      const store = getDemoStore();
      const company = store.companies.find((c) => c._id === id);
      if (!company) {
        return NextResponse.json(
          { error: "Company not found." },
          { status: 404 }
        );
      }
      company.name = name;
      store.tasks.forEach((t) => {
        if (t.companyId === id) t.companyName = name;
      });
      return NextResponse.json({ company });
    }

    await connectToDatabase();
    const company = await Company.findByIdAndUpdate(
      id,
      { name },
      { new: true }
    ).lean();
    if (!company) {
      return NextResponse.json(
        { error: "Company not found." },
        { status: 404 }
      );
    }
    await Task.updateMany({ companyId: id }, { companyName: name });

    return NextResponse.json({
      company: { _id: company._id.toString(), name: company.name },
    });
  } catch (error) {
    console.error("Update company error:", error);
    return NextResponse.json(
      { error: "Failed to update company." },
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
      { error: "Only Sir / Admin can delete companies." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    if (!isMongoConfigured()) {
      const store = getDemoStore();
      if (store.companies.length <= 1) {
        return NextResponse.json(
          { error: "At least one company must remain." },
          { status: 400 }
        );
      }
      const idx = store.companies.findIndex((c) => c._id === id);
      if (idx === -1) {
        return NextResponse.json(
          { error: "Company not found." },
          { status: 404 }
        );
      }
      store.companies.splice(idx, 1);
      store.tasks = store.tasks.filter((t) => t.companyId !== id);
      return NextResponse.json({ ok: true });
    }

    await connectToDatabase();
    const total = await Company.countDocuments({});
    if (total <= 1) {
      return NextResponse.json(
        { error: "At least one company must remain." },
        { status: 400 }
      );
    }
    const deleted = await Company.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Company not found." },
        { status: 404 }
      );
    }
    await Task.deleteMany({ companyId: id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete company error:", error);
    return NextResponse.json(
      { error: "Failed to delete company." },
      { status: 500 }
    );
  }
}

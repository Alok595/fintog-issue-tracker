import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { Company } from "@/models/Company";
import { Task } from "@/models/Task";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isMongoConfigured()) {
    const store = getDemoStore();
    const companies = store.companies.map((c) => ({
      _id: c._id,
      name: c.name,
      openCount: store.tasks.filter(
        (t) =>
          t.status !== "done" &&
          (t.companyId === c._id ||
            (!t.companyId && c._id === "company-fintog"))
      ).length,
    }));
    return NextResponse.json({ companies });
  }

  await connectToDatabase();
  let companies = await Company.find({}).sort({ createdAt: 1 }).lean();

  if (companies.length === 0) {
    const defaultComp = await Company.create({
      name: "Fintog",
      createdBy: session.user.id,
    });
    companies = [defaultComp.toObject()];
  }

  const counts = await Promise.all(
    companies.map((c, idx) => {
      const idStr = c._id.toString();
      if (idx === 0) {
        return Task.countDocuments({
          status: { $ne: "done" },
          $or: [{ companyId: idStr }, { companyId: { $exists: false } }],
        });
      }
      return Task.countDocuments({ status: { $ne: "done" }, companyId: idStr });
    })
  );

  return NextResponse.json({
    companies: companies.map((c, idx) => ({
      _id: c._id.toString(),
      name: c.name,
      openCount: counts[idx] ?? 0,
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
      { error: "Only Sir / Admin can create companies." },
      { status: 403 }
    );
  }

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
      if (
        store.companies.some(
          (c) => c.name.toLowerCase() === name.toLowerCase()
        )
      ) {
        return NextResponse.json(
          { error: "Company already exists." },
          { status: 409 }
        );
      }
      const company = {
        _id: `company-${Date.now()}`,
        name,
        openCount: 0,
      };
      store.companies.push(company);
      return NextResponse.json({ company }, { status: 201 });
    }

    await connectToDatabase();
    const existing = await Company.findOne({
      name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "Company already exists." },
        { status: 409 }
      );
    }

    const created = await Company.create({
      name,
      createdBy: session.user.id,
    });

    return NextResponse.json(
      {
        company: {
          _id: created._id.toString(),
          name: created.name,
          openCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create company error:", error);
    return NextResponse.json(
      { error: "Failed to create company." },
      { status: 500 }
    );
  }
}

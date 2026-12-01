import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import {
  createDemoTask,
  getDemoCounts,
  getDemoStore,
  isMongoConfigured,
} from "@/lib/demo-store";
import { Task } from "@/models/Task";
import { User } from "@/models/User";
import { Company } from "@/models/Company";
import type { SectionTab } from "@/lib/types";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const section = (searchParams.get("section") as SectionTab) || "feed";
  const mineTab =
    searchParams.get("mineTab") === "completed" ? "completed" : "pending";
  const feedTab =
    searchParams.get("feedTab") === "completed" ? "completed" : "left";
  const companyId = searchParams.get("companyId")?.trim();
  const userId = session.user.id;

  if (!isMongoConfigured()) {
    const store = getDemoStore();
    const all = companyId
      ? store.tasks.filter(
          (t) =>
            t.companyId === companyId ||
            (!t.companyId && companyId === "company-fintog")
        )
      : store.tasks;
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    let tasks = all.filter(
      (t) => t.status !== "done" && new Date(t.createdAt).getTime() >= cutoff
    );

    switch (section) {
      case "pending":
        tasks = all;
        break;
      case "mine":
        tasks = all.filter(
          (t) =>
            t.assignedTo?.userId === userId &&
            (mineTab === "completed"
              ? t.status === "done"
              : t.status !== "done")
        );
        break;
      case "requests":
        tasks = all.filter(
          (t) =>
            t.transferRequest?.toUserId === userId &&
            t.transferRequest.status === "pending" &&
            t.status !== "done"
        );
        break;
      case "queries":
        tasks = all.filter((t) => t.status === "query");
        break;
      case "review":
        tasks = all.filter((t) => t.status === "for_review");
        break;
      case "done":
        tasks = all.filter((t) => t.status === "done");
        break;
      case "feed":
      default:
        tasks =
          feedTab === "completed"
            ? all.filter(
                (t) =>
                  t.status === "done" &&
                  new Date(t.completedAt || t.createdAt).getTime() >= cutoff
              )
            : all.filter(
                (t) =>
                  t.status !== "done" &&
                  new Date(t.createdAt).getTime() >= cutoff
              );
        break;
    }

    return NextResponse.json({
      tasks,
      counts: getDemoCounts(userId, companyId),
    });
  }

  await connectToDatabase();
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  let companyScope: Record<string, unknown> = {};
  if (companyId) {
    const firstCompany = await Company.findOne({}).sort({ createdAt: 1 }).lean();
    const isFirst = firstCompany && firstCompany._id.toString() === companyId;
    companyScope = isFirst
      ? {
          $or: [
            { companyId },
            { companyId: { $exists: false } },
            { companyId: null },
          ],
        }
      : { companyId };
  }

  const [
    feedCount,
    pendingCount,
    mineCount,
    requestsCount,
    queriesCount,
    reviewCount,
    doneCount,
  ] = await Promise.all([
    Task.countDocuments({
      ...companyScope,
      status: { $ne: "done" },
      createdAt: { $gte: twentyFourHoursAgo },
    }),
    Task.countDocuments({ ...companyScope, status: { $ne: "done" } }),
    Task.countDocuments({
      ...companyScope,
      "assignedTo.userId": userId,
      status: { $ne: "done" },
    }),
    Task.countDocuments({
      ...companyScope,
      "transferRequest.toUserId": userId,
      "transferRequest.status": "pending",
      status: { $ne: "done" },
    }),
    Task.countDocuments({ ...companyScope, status: "query" }),
    Task.countDocuments({ ...companyScope, status: "for_review" }),
    Task.countDocuments({ ...companyScope, status: "done" }),
  ]);

  let filter: Record<string, unknown> = {
    ...companyScope,
    status: { $ne: "done" },
    createdAt: { $gte: twentyFourHoursAgo },
  };
  let sort: Record<string, 1 | -1> = { createdAt: -1 };

  switch (section) {
    case "pending":
      filter = { ...companyScope };
      break;
    case "mine":
      filter = {
        ...companyScope,
        "assignedTo.userId": userId,
        status: mineTab === "completed" ? "done" : { $ne: "done" },
      };
      if (mineTab === "completed") {
        sort = { completedAt: -1, updatedAt: -1 };
      }
      break;
    case "requests":
      filter = {
        ...companyScope,
        "transferRequest.toUserId": userId,
        "transferRequest.status": "pending",
        status: { $ne: "done" },
      };
      break;
    case "queries":
      filter = { ...companyScope, status: "query" };
      break;
    case "review":
      filter = { ...companyScope, status: "for_review" };
      break;
    case "done":
      filter = { ...companyScope, status: "done" };
      sort = { completedAt: -1, updatedAt: -1 };
      break;
    case "feed":
    default:
      if (feedTab === "completed") {
        filter = {
          ...companyScope,
          status: "done",
          completedAt: { $gte: twentyFourHoursAgo },
        };
        sort = { completedAt: -1, updatedAt: -1 };
      } else {
        filter = {
          ...companyScope,
          status: { $ne: "done" },
          createdAt: { $gte: twentyFourHoursAgo },
        };
      }
      break;
  }

  const tasks = await Task.find(filter).sort(sort).lean();

  return NextResponse.json({
    tasks,
    counts: {
      feed: feedCount,
      pending: pendingCount,
      mine: mineCount,
      requests: requestsCount,
      queries: queriesCount,
      review: reviewCount,
      done: doneCount,
      team: 0,
    },
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      description?: string;
      screenshotUrl?: string;
      screenshotPublicId?: string;
      pageUrl?: string;
      assignedToId?: string;
      companyId?: string;
      companyName?: string;
    };

    const description = body.description?.trim();
    const screenshotUrl = body.screenshotUrl?.trim();
    const assignedToId = body.assignedToId?.trim();
    const companyId = body.companyId?.trim();
    const companyName = body.companyName?.trim();

    if (!description || !screenshotUrl) {
      return NextResponse.json(
        { error: "Description and screenshotUrl are required." },
        { status: 400 }
      );
    }

    if (!isMongoConfigured()) {
      const assignedUser = assignedToId
        ? getDemoStore().users.find((u) => u._id === assignedToId)
        : null;
      const task = createDemoTask({
        companyId,
        companyName,
        description,
        screenshotUrl,
        screenshotPublicId: body.screenshotPublicId,
        pageUrl: body.pageUrl,
        reportedBy: {
          userId: session.user.id,
          name: session.user.name || "Team Member",
        },
        assignedTo: assignedUser
          ? { userId: assignedUser._id, name: assignedUser.name }
          : null,
      });
      return NextResponse.json({ task }, { status: 201 });
    }

    await connectToDatabase();
    let assignedTo: { userId: string; name: string } | null = null;
    if (assignedToId) {
      const target = await User.findById(assignedToId).lean();
      if (target) {
        assignedTo = { userId: target._id.toString(), name: target.name };
      }
    }

    const task = await Task.create({
      companyId: companyId || undefined,
      companyName: companyName || "Fintog",
      description,
      screenshotUrl,
      screenshotPublicId: body.screenshotPublicId,
      pageUrl: body.pageUrl,
      reportedBy: {
        userId: session.user.id,
        name: session.user.name || "Team Member",
      },
      status: assignedTo ? "in_progress" : "open",
      assignedTo,
      history: [
        {
          action: assignedTo
            ? `Assigned to ${assignedTo.name}`
            : "Reported Issue",
          actorId: session.user.id,
          actorName: session.user.name || "Team Member",
          note: description,
          timestamp: new Date(),
        },
      ],
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("Create task error:", error);
    return NextResponse.json(
      { error: "Failed to create task." },
      { status: 500 }
    );
  }
}

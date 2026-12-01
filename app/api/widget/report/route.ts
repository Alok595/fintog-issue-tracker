import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { uploadScreenshot } from "@/lib/cloudinary";
import {
  createDemoTask,
  getDemoStore,
  isCloudinaryConfigured,
  isMongoConfigured,
} from "@/lib/demo-store";
import { Task } from "@/models/Task";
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
      description?: string;
      dataUrl?: string;
      pageUrl?: string;
      reporterId?: string;
      reporterName?: string;
      assignedToId?: string;
      companyId?: string;
      companyName?: string;
    };

    const description = body.description?.trim();
    const dataUrl = body.dataUrl;
    const reporterId = body.reporterId?.trim() || "external-widget";
    const reporterName = body.reporterName?.trim() || "External User";
    const assignedToId = body.assignedToId?.trim();
    const companyId = body.companyId?.trim();
    const companyName = body.companyName?.trim();

    if (!description || !dataUrl || !dataUrl.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Description and valid image dataUrl are required." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    let screenshotUrl = dataUrl;
    let screenshotPublicId: string | undefined = `demo-widget-${Date.now()}`;

    if (isCloudinaryConfigured()) {
      const uploaded = await uploadScreenshot(dataUrl);
      screenshotUrl = uploaded.url;
      screenshotPublicId = uploaded.publicId;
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
        screenshotPublicId,
        pageUrl: body.pageUrl,
        reportedBy: {
          userId: reporterId,
          name: reporterName,
        },
        assignedTo: assignedUser
          ? { userId: assignedUser._id, name: assignedUser.name }
          : null,
      });
      return NextResponse.json(
        { ok: true, id: task._id },
        { status: 201, headers: CORS_HEADERS }
      );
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
      screenshotPublicId,
      pageUrl: body.pageUrl,
      reportedBy: {
        userId: reporterId,
        name: reporterName,
      },
      status: assignedTo ? "in_progress" : "open",
      assignedTo,
      history: [
        {
          action: assignedTo
            ? `Assigned to ${assignedTo.name}`
            : "Reported via Widget",
          actorId: reporterId,
          actorName: reporterName,
          note: description,
          timestamp: new Date(),
        },
      ],
    });

    return NextResponse.json(
      { ok: true, id: task._id.toString() },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("Widget report error:", error);
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "object" && error !== null && "message" in error
          ? String((error as { message: unknown }).message)
          : "Failed to submit widget report.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

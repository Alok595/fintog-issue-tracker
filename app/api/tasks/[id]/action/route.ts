import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { Task } from "@/models/Task";
import { User } from "@/models/User";

type ActionType =
  | "claim"
  | "request_transfer"
  | "accept_transfer"
  | "decline_transfer"
  | "ask_sir"
  | "sir_reply"
  | "mark_for_review"
  | "sir_approve_done"
  | "sir_resend";

export async function POST(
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
    const body = (await req.json()) as {
      action?: ActionType;
      toUserId?: string;
      note?: string;
      question?: string;
      answer?: string;
      message?: string;
    };

    if (!body.action) {
      return NextResponse.json({ error: "Action is required." }, { status: 400 });
    }

    if (!isMongoConfigured()) {
      const store = getDemoStore();
      const task = store.tasks.find((t) => t._id === id);
      if (!task) {
        return NextResponse.json({ error: "Task not found." }, { status: 404 });
      }

      const nowIso = new Date().toISOString();

      switch (body.action) {
        case "claim":
          if (task.assignedTo && task.assignedTo.userId !== actorId) {
            return NextResponse.json(
              { error: `${task.assignedTo.name} is already working on this task.` },
              { status: 409 }
            );
          }
          task.status = "in_progress";
          task.assignedTo = { userId: actorId, name: actorName };
          task.transferRequest = null;
          task.history.push({
            action: "I am working",
            actorId,
            actorName,
            note: `${actorName} started working on this task.`,
            timestamp: nowIso,
          });
          break;

        case "request_transfer": {
          if (task.assignedTo?.userId !== actorId) {
            return NextResponse.json(
              { error: "Only the assigned developer can transfer this task." },
              { status: 403 }
            );
          }
          if (!body.toUserId) {
            return NextResponse.json(
              { error: "Target developer is required." },
              { status: 400 }
            );
          }
          const targetUser = store.users.find((u) => u._id === body.toUserId);
          if (!targetUser) {
            return NextResponse.json(
              { error: "Target developer not found." },
              { status: 404 }
            );
          }
          task.transferRequest = {
            fromUserId: actorId,
            fromUserName: actorName,
            toUserId: targetUser._id,
            toUserName: targetUser.name,
            note: body.note?.trim() || "Can you do this?",
            status: "pending",
            createdAt: nowIso,
          };
          task.history.push({
            action: "Requested Developer",
            actorId,
            actorName,
            note: `Asked ${targetUser.name}: ${body.note?.trim() || "Can you do this?"}`,
            timestamp: nowIso,
          });
          break;
        }

        case "accept_transfer":
          if (
            !task.transferRequest ||
            task.transferRequest.toUserId !== actorId ||
            task.transferRequest.status !== "pending"
          ) {
            return NextResponse.json(
              { error: "No pending transfer request for you." },
              { status: 400 }
            );
          }
          task.transferRequest.status = "accepted";
          task.assignedTo = { userId: actorId, name: actorName };
          task.status = "in_progress";
          task.history.push({
            action: "Accepted Request",
            actorId,
            actorName,
            note: `${actorName} accepted and is now working on this task.`,
            timestamp: nowIso,
          });
          break;

        case "decline_transfer":
          if (
            !task.transferRequest ||
            task.transferRequest.toUserId !== actorId ||
            task.transferRequest.status !== "pending"
          ) {
            return NextResponse.json(
              { error: "No pending transfer request for you." },
              { status: 400 }
            );
          }
          task.transferRequest.status = "declined";
          task.history.push({
            action: "Declined Request",
            actorId,
            actorName,
            note: `${actorName} declined the transfer request.`,
            timestamp: nowIso,
          });
          break;

        case "ask_sir": {
          if (task.assignedTo?.userId !== actorId) {
            return NextResponse.json(
              { error: "Only the assigned developer can ask Sir on this task." },
              { status: 403 }
            );
          }
          const question = body.question?.trim();
          if (!question) {
            return NextResponse.json(
              { error: "Please enter your question for Sir." },
              { status: 400 }
            );
          }
          task.status = "query";
          task.sirQuery = {
            fromUserId: actorId,
            fromUserName: actorName,
            question,
            askedAt: nowIso,
          };
          task.history.push({
            action: "Asked Sir",
            actorId,
            actorName,
            note: question,
            timestamp: nowIso,
          });
          break;
        }

        case "sir_reply": {
          if (session.user.role !== "sir") {
            return NextResponse.json(
              { error: "Only Sir can reply to queries." },
              { status: 403 }
            );
          }
          const answer = body.answer?.trim();
          if (!answer) {
            return NextResponse.json(
              { error: "Please enter an explanation." },
              { status: 400 }
            );
          }
          if (task.sirQuery) {
            task.sirQuery.answer = answer;
            task.sirQuery.answeredAt = nowIso;
          } else {
            task.sirQuery = {
              fromUserId: actorId,
              fromUserName: actorName,
              question: "Clarification",
              answer,
              askedAt: nowIso,
              answeredAt: nowIso,
            };
          }
          task.status = task.assignedTo ? "in_progress" : "open";
          task.history.push({
            action: "Sir Explained",
            actorId,
            actorName,
            note: answer,
            timestamp: nowIso,
          });
          break;
        }

        case "mark_for_review":
          if (task.assignedTo?.userId !== actorId) {
            return NextResponse.json(
              { error: "Only the developer working on this task can mark it as done." },
              { status: 403 }
            );
          }
          task.status = "for_review";
          if (!task.assignedTo) {
            task.assignedTo = { userId: actorId, name: actorName };
          }
          task.history.push({
            action: "Sent for Review",
            actorId,
            actorName,
            note: `${actorName} marked this task as completed and sent it to Sir for review.`,
            timestamp: nowIso,
          });
          break;

        case "sir_approve_done":
          if (
            session.user.role !== "sir" &&
            session.user.role !== "tester"
          ) {
            return NextResponse.json(
              { error: "Only Sir or Tester can mark a task as Completed." },
              { status: 403 }
            );
          }
          task.status = "done";
          task.completedAt = nowIso;
          task.history.push({
            action: "Marked Completed",
            actorId,
            actorName,
            note: `Verified and marked as Completed by ${actorName}.`,
            timestamp: nowIso,
          });
          break;

        case "sir_resend": {
          if (
            session.user.role !== "sir" &&
            session.user.role !== "tester"
          ) {
            return NextResponse.json(
              { error: "Only Sir or Tester can resend a task." },
              { status: 403 }
            );
          }
          const message = body.message?.trim();
          if (!message) {
            return NextResponse.json(
              { error: "Please provide feedback/explanation when resending." },
              { status: 400 }
            );
          }
          task.status = task.assignedTo ? "in_progress" : "open";
          task.reviewFeedback = {
            message,
            sentBackBy: actorName,
            sentBackAt: nowIso,
          };
          task.completedAt = null;
          task.history.push({
            action: "Resent by Sir",
            actorId,
            actorName,
            note: message,
            timestamp: nowIso,
          });
          break;
        }

        default:
          return NextResponse.json({ error: "Unknown action." }, { status: 400 });
      }

      task.updatedAt = nowIso;
      return NextResponse.json({ task });
    }

    await connectToDatabase();
    const task = await Task.findById(id);

    if (!task) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const now = new Date();

    switch (body.action) {
      case "claim": {
        if (task.assignedTo && task.assignedTo.userId !== actorId) {
          return NextResponse.json(
            { error: `${task.assignedTo.name} is already working on this task.` },
            { status: 409 }
          );
        }
        task.status = "in_progress";
        task.assignedTo = { userId: actorId, name: actorName };
        task.transferRequest = null;
        task.history.push({
          action: "I am working",
          actorId,
          actorName,
          note: `${actorName} started working on this task.`,
          timestamp: now,
        });
        break;
      }

      case "request_transfer": {
        if (task.assignedTo?.userId !== actorId) {
          return NextResponse.json(
            { error: "Only the assigned developer can transfer this task." },
            { status: 403 }
          );
        }
        if (!body.toUserId) {
          return NextResponse.json(
            { error: "Target developer is required." },
            { status: 400 }
          );
        }
        const targetUser = await User.findById(body.toUserId).lean();
        if (!targetUser) {
          return NextResponse.json(
            { error: "Target developer not found." },
            { status: 404 }
          );
        }
        task.transferRequest = {
          fromUserId: actorId,
          fromUserName: actorName,
          toUserId: targetUser._id.toString(),
          toUserName: targetUser.name,
          note: body.note?.trim() || "Can you do this?",
          status: "pending",
          createdAt: now,
        };
        task.history.push({
          action: "Requested Developer",
          actorId,
          actorName,
          note: `Asked ${targetUser.name}: ${body.note?.trim() || "Can you do this?"}`,
          timestamp: now,
        });
        break;
      }

      case "accept_transfer": {
        if (
          !task.transferRequest ||
          task.transferRequest.toUserId !== actorId ||
          task.transferRequest.status !== "pending"
        ) {
          return NextResponse.json(
            { error: "No pending transfer request for you." },
            { status: 400 }
          );
        }
        task.transferRequest.status = "accepted";
        task.assignedTo = { userId: actorId, name: actorName };
        task.status = "in_progress";
        task.history.push({
          action: "Accepted Request",
          actorId,
          actorName,
          note: `${actorName} accepted and is now working on this task.`,
          timestamp: now,
        });
        break;
      }

      case "decline_transfer": {
        if (
          !task.transferRequest ||
          task.transferRequest.toUserId !== actorId ||
          task.transferRequest.status !== "pending"
        ) {
          return NextResponse.json(
            { error: "No pending transfer request for you." },
            { status: 400 }
          );
        }
        task.transferRequest.status = "declined";
        task.history.push({
          action: "Declined Request",
          actorId,
          actorName,
          note: `${actorName} declined the transfer request.`,
          timestamp: now,
        });
        break;
      }

      case "ask_sir": {
        if (task.assignedTo?.userId !== actorId) {
          return NextResponse.json(
            { error: "Only the assigned developer can ask Sir on this task." },
            { status: 403 }
          );
        }
        const question = body.question?.trim();
        if (!question) {
          return NextResponse.json(
            { error: "Please enter your question for Sir." },
            { status: 400 }
          );
        }
        task.status = "query";
        task.sirQuery = {
          fromUserId: actorId,
          fromUserName: actorName,
          question,
          askedAt: now,
        };
        task.history.push({
          action: "Asked Sir",
          actorId,
          actorName,
          note: question,
          timestamp: now,
        });
        break;
      }

      case "sir_reply": {
        if (session.user.role !== "sir") {
          return NextResponse.json(
            { error: "Only Sir can reply to queries." },
            { status: 403 }
          );
        }
        const answer = body.answer?.trim();
        if (!answer) {
          return NextResponse.json(
            { error: "Please enter an explanation." },
            { status: 400 }
          );
        }
        if (task.sirQuery) {
          task.sirQuery.answer = answer;
          task.sirQuery.answeredAt = now;
        } else {
          task.sirQuery = {
            fromUserId: actorId,
            fromUserName: actorName,
            question: "Clarification",
            answer,
            askedAt: now,
            answeredAt: now,
          };
        }
        task.status = task.assignedTo ? "in_progress" : "open";
        task.history.push({
          action: "Sir Explained",
          actorId,
          actorName,
          note: answer,
          timestamp: now,
        });
        break;
      }

      case "mark_for_review": {
        if (task.assignedTo?.userId !== actorId) {
          return NextResponse.json(
            { error: "Only the developer working on this task can mark it as done." },
            { status: 403 }
          );
        }
        task.status = "for_review";
        if (!task.assignedTo) {
          task.assignedTo = { userId: actorId, name: actorName };
        }
        task.history.push({
          action: "Sent for Review",
          actorId,
          actorName,
          note: `${actorName} marked this task as completed and sent it to Sir for review.`,
          timestamp: now,
        });
        break;
      }

      case "sir_approve_done": {
        if (
          session.user.role !== "sir" &&
          session.user.role !== "tester"
        ) {
          return NextResponse.json(
            { error: "Only Sir or Tester can mark a task as Completed." },
            { status: 403 }
          );
        }
        task.status = "done";
        task.completedAt = now;
        task.history.push({
          action: "Marked Completed",
          actorId,
          actorName,
          note: `Verified and marked as Completed by ${actorName}.`,
          timestamp: now,
        });
        break;
      }

      case "sir_resend": {
        if (
          session.user.role !== "sir" &&
          session.user.role !== "tester"
        ) {
          return NextResponse.json(
            { error: "Only Sir or Tester can resend a task." },
            { status: 403 }
          );
        }
        const message = body.message?.trim();
        if (!message) {
          return NextResponse.json(
            { error: "Please provide feedback/explanation when resending." },
            { status: 400 }
          );
        }
        task.status = task.assignedTo ? "in_progress" : "open";
        task.reviewFeedback = {
          message,
          sentBackBy: actorName,
          sentBackAt: now,
        };
        task.completedAt = null;
        task.history.push({
          action: "Resent by Sir",
          actorId,
          actorName,
          note: message,
          timestamp: now,
        });
        break;
      }

      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    await task.save();
    return NextResponse.json({ task });
  } catch (error) {
    console.error("Task action error:", error);
    return NextResponse.json(
      { error: "Failed to update task." },
      { status: 500 }
    );
  }
}

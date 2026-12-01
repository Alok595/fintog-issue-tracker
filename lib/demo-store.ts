import type {
  CompanyDTO,
  TaskDTO,
  TaskStatus,
  TeamMemberDTO,
  UserRole,
} from "@/lib/types";

export interface DemoUser extends TeamMemberDTO {
  password: string;
}

interface DemoStore {
  companies: CompanyDTO[];
  users: DemoUser[];
  tasks: TaskDTO[];
}

declare global {
  var __managetwpDemoStore: DemoStore | undefined;
}

export function isMongoConfigured(): boolean {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return false;
  if (uri.includes("<username>") || uri.includes("cluster.mongodb.net")) {
    return false;
  }
  return true;
}

export function isCloudinaryConfigured(): boolean {
  const name = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!name || !key || !secret) return false;
  if (
    name.startsWith("your-") ||
    key.startsWith("your-") ||
    secret.startsWith("your-")
  ) {
    return false;
  }
  return true;
}

function createSampleSvgDataUrl(title: string, subtitle: string, accent: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
    <rect width="960" height="540" fill="#09090b"/>
    <rect x="40" y="40" width="880" height="460" rx="16" fill="#18181b" stroke="#27272a" stroke-width="2"/>
    <rect x="80" y="90" width="320" height="44" rx="10" fill="#27272a"/>
    <text x="100" y="118" fill="#f4f4f5" font-family="sans-serif" font-size="18" font-weight="bold">${title}</text>
    <text x="80" y="175" fill="#a1a1aa" font-family="sans-serif" font-size="16">${subtitle}</text>
    <rect x="80" y="220" width="260" height="120" rx="12" fill="#09090b" stroke="${accent}" stroke-width="4"/>
    <circle cx="210" cy="280" r="38" fill="none" stroke="#ef4444" stroke-width="5"/>
    <line x1="420" y1="220" x2="270" y2="270" stroke="#ef4444" stroke-width="5"/>
    <polygon points="262,272 280,260 278,278" fill="#ef4444"/>
    <text x="435" y="228" fill="#fca5a5" font-family="sans-serif" font-size="16" font-weight="bold">Highlighted Issue Area</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getDemoStore(): DemoStore {
  if (!global.__managetwpDemoStore) {
    const now = new Date().toISOString();
    global.__managetwpDemoStore = {
      companies: [
        {
          _id: "company-fintog",
          name: "Fintog",
        },
      ],
      users: [
        {
          _id: "demo-fintog-admin",
          name: "Fintog Admin",
          email: "fintog@gmail.com",
          password: "fintog@",
          role: "sir",
        },
        {
          _id: "demo-alok",
          name: "Alok",
          email: "alok@managetwp.test",
          password: "test1234",
          role: "developer",
        },
        {
          _id: "demo-dev2",
          name: "Dev 2",
          email: "dev2@managetwp.test",
          password: "test1234",
          role: "developer",
        },
        {
          _id: "demo-sir",
          name: "Sir",
          email: "sir@managetwp.test",
          password: "test1234",
          role: "sir",
        },
        {
          _id: "demo-tester",
          name: "Tester",
          email: "tester@managetwp.test",
          password: "test1234",
          role: "tester",
        },
      ],
      tasks: [
        {
          _id: "demo-task-1",
          companyId: "company-fintog",
          companyName: "Fintog",
          description:
            "Discount badge on checkout card shows -150% instead of 15%.",
          screenshotUrl: createSampleSvgDataUrl(
            "Checkout Discount Bug",
            "Badge shows -150% OFF instead of 15% OFF",
            "#f59e0b"
          ),
          pageUrl: "/demo",
          reportedBy: { userId: "demo-tester", name: "Tester" },
          status: "open",
          assignedTo: null,
          transferRequest: null,
          sirQuery: null,
          reviewFeedback: null,
          completedAt: null,
          history: [
            {
              action: "Reported Issue",
              actorId: "demo-tester",
              actorName: "Tester",
              note: "Discount badge on checkout card shows -150% instead of 15%.",
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        },
        {
          _id: "demo-task-2",
          companyId: "company-fintog",
          companyName: "Fintog",
          description:
            "Submit button stays disabled even after entering a valid email.",
          screenshotUrl: createSampleSvgDataUrl(
            "Form Validation Issue",
            "Submit button remains disabled on valid email input",
            "#ef4444"
          ),
          pageUrl: "/demo",
          reportedBy: { userId: "demo-tester", name: "Tester" },
          status: "open",
          assignedTo: null,
          transferRequest: null,
          sirQuery: null,
          reviewFeedback: null,
          completedAt: null,
          history: [
            {
              action: "Reported Issue",
              actorId: "demo-tester",
              actorName: "Tester",
              note: "Submit button stays disabled even after entering a valid email.",
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        },
      ],
    };
  }

  const store = global.__managetwpDemoStore;
  if (!store.companies) {
    store.companies = [{ _id: "company-fintog", name: "Fintog" }];
  }
  if (!store.users.some((u) => u.email === "fintog@gmail.com")) {
    store.users.unshift({
      _id: "demo-fintog-admin",
      name: "Fintog Admin",
      email: "fintog@gmail.com",
      password: "fintog@",
      role: "sir",
    });
  }
  return store;
}

export function getDemoCounts(userId: string, companyId?: string) {
  const allTasks = getDemoStore().tasks;
  const tasks = companyId
    ? allTasks.filter(
        (t) =>
          t.companyId === companyId ||
          (!t.companyId && companyId === "company-fintog")
      )
    : allTasks;
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return {
    feed: tasks.filter(
      (t) => t.status !== "done" && new Date(t.createdAt).getTime() >= cutoff
    ).length,
    pending: tasks.filter((t) => t.status !== "done").length,
    mine: tasks.filter(
      (t) => t.assignedTo?.userId === userId && t.status !== "done"
    ).length,
    requests: tasks.filter(
      (t) =>
        t.transferRequest?.toUserId === userId &&
        t.transferRequest.status === "pending" &&
        t.status !== "done"
    ).length,
    queries: tasks.filter((t) => t.status === "query").length,
    review: tasks.filter((t) => t.status === "for_review").length,
    done: tasks.filter((t) => t.status === "done").length,
    team: 0,
  };
}

export function addDemoUser(
  name: string,
  email: string,
  password: string,
  role: UserRole
): DemoUser {
  const store = getDemoStore();
  const user: DemoUser = {
    _id: `demo-${Date.now()}`,
    name,
    email,
    password,
    role,
  };
  store.users.push(user);
  return user;
}

export function createDemoTask(input: {
  companyId?: string;
  companyName?: string;
  description: string;
  screenshotUrl: string;
  screenshotPublicId?: string;
  pageUrl?: string;
  reportedBy: { userId: string; name: string };
  assignedTo?: { userId: string; name: string } | null;
}): TaskDTO {
  const store = getDemoStore();
  const now = new Date().toISOString();
  const isAssigned = Boolean(input.assignedTo);
  const task: TaskDTO = {
    _id: `demo-task-${Date.now()}`,
    companyId: input.companyId || "company-fintog",
    companyName: input.companyName || "Fintog",
    description: input.description,
    screenshotUrl: input.screenshotUrl,
    screenshotPublicId: input.screenshotPublicId,
    pageUrl: input.pageUrl,
    reportedBy: input.reportedBy,
    status: (isAssigned ? "in_progress" : "open") as TaskStatus,
    assignedTo: input.assignedTo ?? null,
    transferRequest: null,
    sirQuery: null,
    reviewFeedback: null,
    completedAt: null,
    history: [
      {
        action: isAssigned
          ? `Assigned to ${input.assignedTo?.name}`
          : "Reported Issue",
        actorId: input.reportedBy.userId,
        actorName: input.reportedBy.name,
        note: input.description,
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  store.tasks.unshift(task);
  return task;
}

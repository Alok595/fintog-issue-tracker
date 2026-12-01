export type UserRole = "developer" | "sir" | "tester";

export type TaskStatus = "open" | "in_progress" | "query" | "for_review" | "done";

export type SectionTab =
  | "feed"
  | "pending"
  | "mine"
  | "requests"
  | "queries"
  | "review"
  | "done"
  | "team";

export interface TaskUserRef {
  userId: string;
  name: string;
}

export interface TaskTransferRequest {
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  note?: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
}

export interface TaskSirQuery {
  fromUserId: string;
  fromUserName: string;
  question: string;
  answer?: string;
  askedAt: string;
  answeredAt?: string;
}

export interface TaskReviewFeedback {
  message: string;
  sentBackBy: string;
  sentBackAt: string;
}

export interface TaskHistoryEntry {
  action: string;
  actorId: string;
  actorName: string;
  note?: string;
  timestamp: string;
}

export interface CompanyDTO {
  _id: string;
  name: string;
  openCount?: number;
}

export interface TaskDTO {
  _id: string;
  companyId?: string;
  companyName?: string;
  description: string;
  screenshotUrl: string;
  screenshotPublicId?: string;
  pageUrl?: string;
  reportedBy: TaskUserRef;
  status: TaskStatus;
  assignedTo?: TaskUserRef | null;
  transferRequest?: TaskTransferRequest | null;
  sirQuery?: TaskSirQuery | null;
  reviewFeedback?: TaskReviewFeedback | null;
  completedAt?: string | null;
  history: TaskHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface TeamMemberDTO {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
}

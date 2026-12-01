import mongoose, { Schema, type Document, type Model } from "mongoose";

export type TaskStatus = "open" | "in_progress" | "query" | "for_review" | "done";

export interface IUserRef {
  userId: string;
  name: string;
}

export interface ITransferRequest {
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  note?: string;
  status: "pending" | "accepted" | "declined";
  createdAt: Date;
}

export interface ISirQuery {
  fromUserId: string;
  fromUserName: string;
  question: string;
  answer?: string;
  askedAt: Date;
  answeredAt?: Date;
}

export interface IReviewFeedback {
  message: string;
  sentBackBy: string;
  sentBackAt: Date;
}

export interface IHistoryEntry {
  action: string;
  actorId: string;
  actorName: string;
  note?: string;
  timestamp: Date;
}

export interface ITask extends Document {
  companyId?: string;
  companyName?: string;
  description: string;
  screenshotUrl: string;
  screenshotPublicId?: string;
  pageUrl?: string;
  reportedBy: IUserRef;
  status: TaskStatus;
  assignedTo?: IUserRef | null;
  transferRequest?: ITransferRequest | null;
  sirQuery?: ISirQuery | null;
  reviewFeedback?: IReviewFeedback | null;
  completedAt?: Date | null;
  history: IHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const UserRefSchema = new Schema<IUserRef>(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
  },
  { _id: false }
);

const TransferRequestSchema = new Schema<ITransferRequest>(
  {
    fromUserId: { type: String, required: true },
    fromUserName: { type: String, required: true },
    toUserId: { type: String, required: true },
    toUserName: { type: String, required: true },
    note: { type: String },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined"],
      default: "pending",
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const SirQuerySchema = new Schema<ISirQuery>(
  {
    fromUserId: { type: String, required: true },
    fromUserName: { type: String, required: true },
    question: { type: String, required: true },
    answer: { type: String },
    askedAt: { type: Date, default: Date.now },
    answeredAt: { type: Date },
  },
  { _id: false }
);

const ReviewFeedbackSchema = new Schema<IReviewFeedback>(
  {
    message: { type: String, required: true },
    sentBackBy: { type: String, required: true },
    sentBackAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const HistoryEntrySchema = new Schema<IHistoryEntry>(
  {
    action: { type: String, required: true },
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    note: { type: String },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const TaskSchema = new Schema<ITask>(
  {
    companyId: { type: String, index: true },
    companyName: { type: String, default: "Fintog" },
    description: { type: String, required: true, trim: true },
    screenshotUrl: { type: String, required: true },
    screenshotPublicId: { type: String },
    pageUrl: { type: String },
    reportedBy: { type: UserRefSchema, required: true },
    status: {
      type: String,
      enum: ["open", "in_progress", "query", "for_review", "done"],
      default: "open",
      index: true,
    },
    assignedTo: { type: UserRefSchema, default: null },
    transferRequest: { type: TransferRequestSchema, default: null },
    sirQuery: { type: SirQuerySchema, default: null },
    reviewFeedback: { type: ReviewFeedbackSchema, default: null },
    completedAt: { type: Date, default: null, index: true },
    history: { type: [HistoryEntrySchema], default: [] },
  },
  { timestamps: true }
);

export const Task: Model<ITask> =
  mongoose.models.Task ?? mongoose.model<ITask>("Task", TaskSchema);

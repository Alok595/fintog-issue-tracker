import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICompany extends Document {
  name: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true }
);

export const Company: Model<ICompany> =
  mongoose.models.Company ?? mongoose.model<ICompany>("Company", CompanySchema);

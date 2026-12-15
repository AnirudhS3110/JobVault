import { model, Schema, type HydratedDocument } from 'mongoose';

export interface IUser {
  googleId: string;
  email: string;
  name: string;
  profilePicture: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

const userSchema = new Schema<IUser>(
  {
    googleId: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    profilePicture: { type: String, default: null },
  },
  { timestamps: true },
);

export const User = model<IUser>('User', userSchema);

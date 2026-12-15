import mongoose from 'mongoose';

/**
 * Connects to MongoDB. Not called during server startup yet;
 * the first database-backed feature will wire it in.
 */
export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

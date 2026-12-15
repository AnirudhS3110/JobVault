import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../config/database.js';

let mongod: MongoMemoryServer | undefined;

export async function startTestDatabase(): Promise<void> {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri('jobvault-test'));
}

export async function stopTestDatabase(): Promise<void> {
  await disconnectDatabase();
  await mongod?.stop();
  mongod = undefined;
}

export async function clearTestDatabase(): Promise<void> {
  const collections = await mongoose.connection.db?.collections();
  await Promise.all((collections ?? []).map((collection) => collection.deleteMany({})));
}

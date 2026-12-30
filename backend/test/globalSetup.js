import { MongoMemoryReplSet } from 'mongodb-memory-server';

/**
 * Runs once before all test files. Tests never use the real (Atlas) database:
 * they share this temporary in-memory replica set, and each test file gets its
 * own database inside it.
 */
export default async function setup(project) {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  project.provide('mongoUri', replSet.getUri());
  return async () => {
    await replSet.stop();
  };
}

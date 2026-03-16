"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.testPrisma = void 0;
exports.resetDb = resetDb;
exports.disconnectTestDb = disconnectTestDb;
const client_1 = require("@prisma/client");
const DATABASE_TEST_URL = process.env.DATABASE_TEST_URL || 'postgresql://postgres:password@localhost:5432/plannerdb_test';
exports.testPrisma = new client_1.PrismaClient({
    datasources: { db: { url: DATABASE_TEST_URL } },
});
async function resetDb() {
    // Delete in child-first order to respect FK constraints
    await exports.testPrisma.notification.deleteMany();
    await exports.testPrisma.reminder.deleteMany();
    await exports.testPrisma.goalTask.deleteMany();
    await exports.testPrisma.taskCompletionLog.deleteMany();
    await exports.testPrisma.refreshToken.deleteMany();
    await exports.testPrisma.streak.deleteMany();
    await exports.testPrisma.task.deleteMany();
    await exports.testPrisma.goal.deleteMany();
    await exports.testPrisma.category.deleteMany();
    await exports.testPrisma.user.deleteMany();
}
async function disconnectTestDb() {
    await exports.testPrisma.$disconnect();
}

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.api = void 0;
exports.createTestUser = createTestUser;
exports.getAuthToken = getAuthToken;
const supertest_1 = __importDefault(require("supertest"));
const app_1 = __importDefault(require("../../src/app"));
const testDb_1 = require("./testDb");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
exports.api = (0, supertest_1.default)(app_1.default);
async function createTestUser(overrides = {}) {
    const { name = 'Test User', email = 'test@example.com', password = 'password123' } = overrides;
    const user = await testDb_1.testPrisma.user.create({
        data: {
            name,
            email,
            passwordHash: await bcryptjs_1.default.hash(password, 10),
            streak: { create: {} },
        },
        select: { id: true, email: true, name: true },
    });
    return user;
}
async function getAuthToken(email = 'test@example.com', password = 'password123') {
    const res = await exports.api.post('/api/auth/login').send({ email, password });
    if (res.status !== 200) {
        throw new Error(`Login failed: ${JSON.stringify(res.body)}`);
    }
    return {
        accessToken: res.body.data.accessToken,
        refreshToken: res.body.data.refreshToken,
        userId: res.body.data.user.id,
    };
}

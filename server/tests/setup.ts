import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

beforeAll(async () => {
    // Add any global setup here
});

afterAll(async () => {
    await prisma.$disconnect();
});

export { prisma };

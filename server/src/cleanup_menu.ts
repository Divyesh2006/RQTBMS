import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function cleanup() {
    try {
        const restaurantId = 'aeb6f95b-c880-470d-8a9d-19aab4cb7717';

        console.log(`🧹 Cleaning up menu for restaurant ID: ${restaurantId}`);

        // Delete menu items first (due to FK constraints if any)
        const deletedItems = await prisma.menuItem.deleteMany({
            where: { restaurantId }
        });
        console.log(`✅ Deleted ${deletedItems.count} menu items`);

        // Delete categories
        const deletedCategories = await prisma.menuCategory.deleteMany({
            where: { restaurantId }
        });
        console.log(`✅ Deleted ${deletedCategories.count} categories`);

        console.log('✨ Cleanup complete!');
    } catch (err) {
        console.error('❌ Cleanup failed:', err);
    } finally {
        await prisma.$disconnect();
    }
}

cleanup();

import { PrismaClient, TableStatus } from '@prisma/client';
const prisma = new PrismaClient();

async function seed() {
    try {
        const restaurantId = 'aeb6f95b-c880-470d-8a9d-19aab4cb7717'; // From previous check

        console.log('🌱 Seeding Barbequeen data...');

        // 1. Update Name correctly
        await prisma.restaurant.update({
            where: { id: restaurantId },
            data: { name: 'Barbequeen' }
        });

        // 2. Add Tables
        console.log('  - Adding tables...');
        const tableData = [
            { tableNumber: 'T1', capacity: 2 },
            { tableNumber: 'T2', capacity: 4 },
            { tableNumber: 'T3', capacity: 4 },
            { tableNumber: 'T4', capacity: 6 },
            { tableNumber: 'T5', capacity: 2, status: TableStatus.OCCUPIED },
        ];

        for (const t of tableData) {
            await prisma.table.upsert({
                where: { restaurantId_tableNumber: { restaurantId, tableNumber: t.tableNumber } },
                update: t,
                create: { restaurantId, ...t }
            });
        }

        // 3. Add Menu Categories
        console.log('  - Adding menu...');
        const categories = ['Starters', 'Main Course', 'Desserts', 'Beverages'];
        for (const name of categories) {
            const category = await prisma.menuCategory.upsert({
                where: { restaurantId_name: { restaurantId, name } },
                update: {},
                create: { restaurantId, name }
            });

            // Add items
            await prisma.menuItem.create({
                data: {
                    restaurantId,
                    categoryId: category.id,
                    name: `${name} Item 1`,
                    price: 150 + Math.random() * 500,
                    description: `A delicious ${name.toLowerCase()} for our guests.`,
                    isAvailable: true
                }
            });
        }

        console.log('✅ Barbequeen seeded successfully!');
    } catch (err) {
        console.error('❌ Seeding failed:', err);
    } finally {
        await prisma.$disconnect();
    }
}

seed();

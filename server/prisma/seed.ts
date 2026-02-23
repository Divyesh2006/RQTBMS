import { PrismaClient, UserRole, TableStatus, QueueStatus, OrderStatus, OrderType, PaymentStatus, BookingStatus } from '@prisma/client';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting seed...');

    const passwordHash = await bcrypt.hash('Password123!', 10);

    // 1. Create System Admin
    console.log('  - Creating admin...');
    await prisma.user.upsert({
        where: { email: 'admin@queuedine.io' },
        update: { passwordHash: passwordHash },
        create: {
            email: 'admin@queuedine.io',
            passwordHash: passwordHash,
            fullName: 'System Admin',
            role: UserRole.ADMIN,
        },
    });

    // 2. Create Customers
    console.log('  - Creating customers...');
    const customerEmails = ['customer1@test.com', 'customer2@test.com', 'customer3@test.com', 'customer4@test.com', 'customer5@test.com'];
    const customers = [];
    for (const email of customerEmails) {
        const customer = await prisma.user.upsert({
            where: { email },
            update: { passwordHash: passwordHash },
            create: {
                email,
                passwordHash,
                fullName: `Test Customer ${email.split('@')[0].slice(-1)}`,
                role: UserRole.CUSTOMER,
            },
        });
        customers.push(customer);
    }

    // 3. Demo Restaurants
    const restaurantConfigs = [
        { id: 'b7b8b2e1-4b1a-4b1a-9c1a-1a2b3c4d5e61', name: 'Small Bistro', capacity: 10, tables: 10, cuisine: 'French' },
        { id: 'b7b8b2e1-4b1a-4b1a-9c1a-1a2b3c4d5e62', name: 'Grand Italian', capacity: 20, tables: 20, cuisine: 'Italian' },
        { id: 'b7b8b2e1-4b1a-4b1a-9c1a-1a2b3c4d5e63', name: 'Sushi Palace', capacity: 30, tables: 30, cuisine: 'Japanese' },
    ];

    for (const config of restaurantConfigs) {
        console.log(`  - Setting up restaurant: ${config.name}...`);
        const ownerEmail = `owner_${config.name.toLowerCase().replace(' ', '_')}@test.com`;

        const owner = await prisma.user.upsert({
            where: { email: ownerEmail },
            update: { passwordHash: passwordHash },
            create: {
                email: ownerEmail,
                passwordHash: passwordHash,
                fullName: `${config.name} Owner`,
                role: UserRole.RESTAURANT_OWNER,
            },
        });

        // DEEP CLEAN: Delete ALL existing restaurants and their data for this owner to prevent duplicates
        const existingRestaurants = await prisma.restaurant.findMany({
            where: { ownerId: owner.id }
        });

        for (const er of existingRestaurants) {
            await prisma.table.deleteMany({ where: { restaurantId: er.id } });
            await prisma.menuCategory.deleteMany({ where: { restaurantId: er.id } });
            await prisma.menuItem.deleteMany({ where: { restaurantId: er.id } });
            await prisma.restaurantAnalyticsSnapshot.deleteMany({ where: { restaurantId: er.id } });
            await prisma.waitTimeAnalytics.deleteMany({ where: { restaurantId: er.id } });
            await prisma.queue.deleteMany({ where: { restaurantId: er.id } });
            await prisma.booking.deleteMany({ where: { restaurantId: er.id } });
            await prisma.order.deleteMany({ where: { restaurantId: er.id } });
            // Now delete the restaurant itself
            await prisma.restaurant.delete({ where: { id: er.id } });
        }

        console.log(`    - Cleaned up ${existingRestaurants.length} existing restaurants for ${ownerEmail}`);

        const restaurant = await prisma.restaurant.create({
            data: {
                id: config.id,
                ownerId: owner.id,
                name: config.name,
                description: `A beautiful demo restaurant specializing in ${config.cuisine} cuisine.`,
                address: `${Math.floor(Math.random() * 999)} Main St, Food City`,
                cuisineType: config.cuisine,
                isApproved: true,
                isActive: true,
                averageWaitTime: 15,
                avgCleaningTimeMinutes: 5,
                ml_model_data: { rmse_last_100: 5.0 },
            },
        });

        // 4. Create Tables
        console.log(`    - Creating tables for ${config.name}...`);
        const tables = [];
        for (let i = 1; i <= config.tables; i++) {
            const table = await prisma.table.create({
                data: {
                    restaurantId: restaurant.id,
                    tableNumber: `T${i}`,
                    capacity: i % 2 === 0 ? 2 : 4,
                    status: i % 5 === 0 ? TableStatus.OCCUPIED : TableStatus.AVAILABLE,
                },
            });
            tables.push(table);
        }

        // 5. Create Menu Categories & Items
        console.log(`    - Creating menu for ${config.name}...`);
        const categories = ['STARTER', 'MAIN', 'DESSERT', 'BEVERAGE'];
        for (const catName of categories) {
            const category = await prisma.menuCategory.create({
                data: {
                    restaurantId: restaurant.id,
                    name: catName,
                },
            });

            for (let j = 1; j <= 4; j++) {
                await prisma.menuItem.create({
                    data: {
                        restaurantId: restaurant.id,
                        categoryId: category.id,
                        name: `${config.cuisine} ${catName} ${j}`,
                        description: `Delicious ${config.cuisine} ${catName.toLowerCase()} item.`,
                        price: 10 + Math.random() * 30,
                        courseType: catName.toLowerCase(),
                        preparationTime: 15 + Math.random() * 15,
                        dietaryTags: ['VEGETARIAN'],
                    },
                });
            }
        }

        // 6. Create Active Queue Entries
        console.log(`    - Creating active queue for ${config.name}...`);
        for (let i = 0; i < 3; i++) {
            await prisma.queue.create({
                data: {
                    restaurantId: restaurant.id,
                    customerId: customers[i].id,
                    partySize: 2 + i,
                    queuePosition: i + 1,
                    status: QueueStatus.WAITING,
                    estimatedWaitTime: (i + 1) * 10,
                    joinedAt: new Date(Date.now() - (30 - i * 10) * 60000),
                },
            });
        }

        // 7. Create Historical Analytics Data (Last 7 Days)
        console.log(`    - Generating historical analytics for ${config.name}...`);
        const now = new Date();
        for (let d = 0; d < 7; d++) {
            const date = new Date(now);
            date.setDate(date.getDate() - d);

            for (let h = 11; h <= 22; h++) { // Lunch to Dinner hours
                const snapshotHour = new Date(date);
                snapshotHour.setHours(h, 0, 0, 0);

                await prisma.restaurantAnalyticsSnapshot.create({
                    data: {
                        restaurantId: restaurant.id,
                        snapshotHour,
                        avgWaitMins: 15 + Math.random() * 25,
                        avgAiAccuracy: 85 + Math.random() * 10,
                        totalQueueJoins: Math.floor(Math.random() * 20) + 5,
                        totalSeated: Math.floor(Math.random() * 15) + 5,
                        totalNoShows: Math.floor(Math.random() * 3),
                        peakQueueLen: Math.floor(Math.random() * 10) + 2,
                        aiPredictCount: 15,
                        erlangPredictCount: 5,
                    },
                });

                // Also create WaitTimeAnalytics for the hour/day
                await prisma.waitTimeAnalytics.create({
                    data: {
                        restaurantId: restaurant.id,
                        date: date,
                        hour: h,
                        dayOfWeek: date.getDay(),
                        partySize: 2,
                        queuePosition: 1,
                        peopleAheadInQueue: 0,
                        estimatedWaitTime: 20,
                        actualWaitTime: 18,
                        availableTables: 10,
                        totalTables: config.tables,
                        occupiedTables: 5,
                        queueLength: 2,
                        predictionError: 2,
                        predictionAccuracy: 90.0,
                    }
                });
            }
        }
    }

    console.log('✅ Seed completed successfully!');
}

main()
    .catch((e) => {
        console.error('❌ Seed failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });


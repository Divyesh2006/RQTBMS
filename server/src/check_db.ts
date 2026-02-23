
import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';

const prisma = new PrismaClient();

async function main() {
    const data: any = {};

    console.log('--- Fetching RESTAURANT_OWNER users ---');
    const users = await prisma.user.findMany({
        where: { role: 'RESTAURANT_OWNER' },
        include: { ownedRestaurants: true }
    });

    data.users = users.map(u => ({
        email: u.email,
        id: u.id,
        restaurants: u.ownedRestaurants.map(r => ({
            id: r.id,
            name: r.name,
            isApproved: r.isApproved
        }))
    }));

    console.log('--- Fetching Menu Categories ---');
    const categories = await prisma.menuCategory.findMany({
        include: { items: true }
    });
    data.categories = categories.map(c => ({
        id: c.id,
        name: c.name,
        restaurantId: c.restaurantId,
        itemCount: c.items.length
    }));

    console.log('--- Fetching All Restaurants ---');
    const restaurants = await prisma.restaurant.findMany();
    data.allRestaurants = restaurants.map(r => ({
        id: r.id,
        name: r.name,
        ownerId: r.ownerId
    }));

    fs.writeFileSync('db_check.json', JSON.stringify(data, null, 2));
    console.log('✅ Diagnostic data written to db_check.json');
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());

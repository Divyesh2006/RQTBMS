import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function deleteTestRestaurants() {
  try {
    console.log('Connecting to database...');

    // Delete restaurants with these names
    const restaurantNames = ['Test Restaurant', 'Restaurant', 'My Restaurants'];

    for (const name of restaurantNames) {
      console.log(`\nSearching for restaurant: "${name}"...`);
      
      const restaurants = await prisma.restaurant.findMany({
        where: {
          name: {
            contains: name,
            mode: 'insensitive',
          },
        },
        select: {
          id: true,
          name: true,
        },
      });

      if (restaurants.length === 0) {
        console.log(`  No restaurants found with name "${name}"`);
        continue;
      }

      console.log(`  Found ${restaurants.length} restaurant(s):`);
      restaurants.forEach((r) => console.log(`    - ${r.name} (${r.id})`));

      // Delete related data first
      for (const restaurant of restaurants) {
        console.log(`\n  Deleting data for "${restaurant.name}"...`);

        // Delete orders and their items
        const orders = await prisma.order.findMany({
          where: { restaurantId: restaurant.id },
          select: { id: true },
        });

        if (orders.length > 0) {
          await prisma.orderItem.deleteMany({
            where: { orderId: { in: orders.map((o) => o.id) } },
          });
          console.log(`    Deleted ${orders.length} orders and their items`);
        }

        await prisma.order.deleteMany({
          where: { restaurantId: restaurant.id },
        });

        // Delete menu items and categories
        const categories = await prisma.menuCategory.findMany({
          where: { restaurantId: restaurant.id },
          select: { id: true },
        });

        if (categories.length > 0) {
          await prisma.menuItem.deleteMany({
            where: { categoryId: { in: categories.map((c) => c.id) } },
          });
          console.log(`    Deleted menu items`);
        }

        await prisma.menuCategory.deleteMany({
          where: { restaurantId: restaurant.id },
        });
        console.log(`    Deleted menu categories`);

        // Delete bookings
        await prisma.booking.deleteMany({
          where: { restaurantId: restaurant.id },
        });
        console.log(`    Deleted bookings`);

        // Delete queue entries
        await prisma.queue.deleteMany({
          where: { restaurantId: restaurant.id },
        });
        console.log(`    Deleted queue entries`);

        // Delete tables
        await prisma.table.deleteMany({
          where: { restaurantId: restaurant.id },
        });
        console.log(`    Deleted tables`);

        // Delete reviews
        await prisma.review.deleteMany({
          where: { restaurantId: restaurant.id },
        });
        console.log(`    Deleted reviews`);

        // Finally delete the restaurant
        await prisma.restaurant.delete({
          where: { id: restaurant.id },
        });
        console.log(`    ✓ Deleted restaurant "${restaurant.name}"`);
      }
    }

    console.log('\n✅ All test restaurants deleted successfully!');
  } catch (error) {
    console.error('❌ Error deleting test restaurants:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

deleteTestRestaurants()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

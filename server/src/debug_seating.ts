import { PrismaClient, QueueStatus, TableStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function debug() {
    const restaurantId = 'aeb6f95b-c880-470d-8a9d-19aab4cb7717';

    const queue = await prisma.queue.findMany({
        where: { restaurantId, status: QueueStatus.WAITING },
        orderBy: { queuePosition: 'asc' }
    });

    const tables = await prisma.table.findMany({
        where: { restaurantId }
    });

    console.log('--- Queue ---');
    console.table(queue.map(q => ({ id: q.id, pos: q.queuePosition, size: q.partySize })));

    console.log('--- Tables ---');
    console.table(tables.map(t => ({ id: t.id, num: t.tableNumber, cap: t.capacity, status: t.status })));

    if (queue.length > 0 && tables.length > 0) {
        const qid = queue[0].id;
        const tid = tables.find(t => t.status === TableStatus.AVAILABLE)?.id || tables[0].id;

        console.log(`Trying to seat queue ${qid} at table ${tid}...`);

        try {
            // Transaction: update queue, table, and recalculate positions
            const [updatedQueue, updatedTable] = await prisma.$transaction([
                // Update queue entry
                prisma.queue.update({
                    where: { id: qid },
                    data: {
                        status: QueueStatus.SEATED,
                        seatedAt: new Date(),
                        tableId: tid,
                    },
                }),
                // Update table
                prisma.table.update({
                    where: { id: tid },
                    data: {
                        status: TableStatus.OCCUPIED,
                        currentCustomerId: queue[0].customerId,
                        seatedAt: new Date(),
                        estimatedFreeAt: new Date(Date.now() + 60 * 60 * 1000),
                    },
                }),
                // Update positions for remaining queue
                prisma.queue.updateMany({
                    where: {
                        restaurantId: restaurantId,
                        status: QueueStatus.WAITING,
                        queuePosition: { gt: queue[0].queuePosition },
                    },
                    data: { queuePosition: { decrement: 1 } },
                }),
            ]);
            console.log('Successfully seated!');
        } catch (err) {
            console.error('Error in seating:', err);
        }
    }
}

debug();

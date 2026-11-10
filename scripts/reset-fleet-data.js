const { PrismaClient } = require('../src/lib/generated-prisma');
const prisma = new PrismaClient();

async function main() {
    console.log('Starting Fleet Data Reset...');

    try {
        // 1. Unlink Buses from Routes
        console.log('Unlinking buses from routes...');
        await prisma.route.updateMany({
            where: { busId: { not: null } },
            data: { busId: null }
        });

        // 2. Unlink Buses/Armadas from Registrants
        console.log('Unlinking buses/armadas from registrants...');
        await prisma.registrant.updateMany({
            where: { OR: [{ busId: { not: null } }, { armadaId: { not: null } }] },
            data: { busId: null, armadaId: null, status: 'Pending', seatNumber: null, ticketCode: null }
        });

        // 3. Delete Buses
        console.log('Deleting Buses...');
        const deletedBuses = await prisma.bus.deleteMany({});
        console.log(`Deleted ${deletedBuses.count} buses.`);

        // 4. Delete Armadas
        console.log('Deleting Armadas...');
        const deletedArmadas = await prisma.armada.deleteMany({});
        console.log(`Deleted ${deletedArmadas.count} armadas.`);

        console.log('✅ Fleet data cleaned successfully.');
    } catch (error) {
        console.error('❌ Error cleaning data:', error);
    } finally {
        await prisma.$disconnect();
    }
}

main();

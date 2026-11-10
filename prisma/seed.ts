import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Start seeding...');

    // 1. Clean up existing data (optional, in reverse order of dependency)
    // await prisma.registrant.deleteMany();
    // await prisma.bus.deleteMany();
    // await prisma.destination.deleteMany();
    // await prisma.event.deleteMany();

    // 2. Create Event
    const event = await prisma.event.upsert({
        where: { id: 1 },
        update: {},
        create: {
            name: 'Mudik Gratis 2026',
            startDate: new Date('2026-03-01'),
            endDate: new Date('2026-04-10'),
            departureDate: new Date('2026-04-15'),
            isActive: true,
        },
    });

    console.log(`Created event: ${event.name}`);

    // 3. Create Destinations
    const destinationsData = [
        { name: 'Kota Palu', quota: 300 },
        { name: 'Kabupaten Donggala', quota: 150 },
        { name: 'Kabupaten Sigi', quota: 100 },
        { name: 'Kabupaten Parigi Moutong', quota: 200 },
        { name: 'Kabupaten Poso', quota: 150 },
        { name: 'Kabupaten Tojo Una-Una', quota: 100 },
        { name: 'Kabupaten Toli-Toli', quota: 150 },
        { name: 'Kabupaten Buol', quota: 100 },
        { name: 'Kabupaten Banggai', quota: 250 },
        { name: 'Kabupaten Morowali', quota: 200 },
    ];

    const destinations = [];
    for (const dest of destinationsData) {
        const d = await prisma.destination.create({
            data: {
                name: dest.name,
                quota: dest.quota,
                eventId: event.id,
            },
        });
        destinations.push(d);
    }
    console.log(`Created ${destinations.length} destinations`);

    // 4. Create Buses (Optional)
    const bus = await prisma.bus.create({
        data: {
            name: 'Bus 01 (Pariwisata)',
            nopol: 'DN 7777 AA',
            seats: 50,
            destinationId: destinations[0].id, // Palu
        },
    });
    console.log('Created sample bus');

    // 5. Create Registrants (Fake Data)
    const statuses = ['Pending', 'Approved', 'Rejected', 'Approved', 'Pending'];
    const firstNames = ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gita', 'Hadi', 'Indah', 'Joko'];
    const lastNames = ['Saputra', 'Wijaya', 'Lestari', 'Santoso', 'Pratama', 'Ramadhan', 'Kusuma', 'Sari', 'Hidayat', 'Nugroho'];

    for (let i = 0; i < 50; i++) {
        const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        const dest = destinations[Math.floor(Math.random() * destinations.length)];
        const status = statuses[Math.floor(Math.random() * statuses.length)];

        // Random date in March 2026
        const day = Math.floor(Math.random() * 30) + 1;
        const createdAt = new Date(2026, 2, day);

        try {
            await prisma.registrant.create({
                data: {
                    nik: `720${Math.floor(Math.random() * 1000000000000)}`,
                    nama: `${firstName} ${lastName}`,
                    phone: `08${Math.floor(Math.random() * 1000000000)}`,
                    tujuan: dest.name,
                    eventId: event.id,
                    status: status,
                    createdAt: createdAt,
                    updatedAt: createdAt,
                    busId: status === 'Approved' && dest.id === destinations[0].id ? bus.id : null,
                },
            });
        } catch (e) {
            // Ignore unique constraint violations (rare with random)
        }
    }

    console.log('Seeding finished.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

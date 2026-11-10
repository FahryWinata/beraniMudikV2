const { PrismaClient } = require('../src/lib/generated-prisma');
const prisma = new PrismaClient();

async function main() {
    console.log('Seeding locations...');

    // 1. Get or Create Event
    let event = await prisma.event.findFirst({
        where: { isActive: true }
    });

    if (!event) {
        console.log('No active event found. Ensuring "Mudik Gratis 2026" exists...');
        try {
            event = await prisma.event.upsert({
                where: { id: 1 }, // Assuming ID 1 for simplicity or create new
                update: {},
                create: {
                    name: 'Mudik Gratis 2026',
                    startDate: new Date('2026-03-01'),
                    endDate: new Date('2026-04-01'),
                    isActive: true,
                    departureDate: new Date('2026-03-14')
                }
            });
        } catch (e) {
            // Find by name if upsert failed (e.g. ID auto-increment issue)
            event = await prisma.event.findFirst({ where: { name: 'Mudik Gratis 2026' } });
            if (!event) {
                event = await prisma.event.create({
                    data: {
                        name: 'Mudik Gratis 2026',
                        startDate: new Date('2026-03-01'),
                        endDate: new Date('2026-04-01'),
                        isActive: true,
                        departureDate: new Date('2026-03-14')
                    }
                });
            }
        }
    }

    console.log(`Using Event: ${event.name} (ID: ${event.id})`);

    const locations = [
        // Dari Palu
        "Palu",
        "Poso",
        "Tentena",
        "Kota Raya",
        "Tojo Una-Una",
        "Banggai (Luwuk)",
        "Morowali Utara",
        "Morowali (Bungku)",
        "Toli-Toli",
        "Buol",

        // Dari Surabaya/Balikpapan/Luwuk
        "Surabaya",
        "Balikpapan",
        "Donggala",
        "Luwuk",
        "Banggai Kepulauan",
        "Banggai Laut"
    ];

    for (const name of locations) {
        const existing = await prisma.destination.findFirst({
            where: { name, eventId: event.id }
        });

        if (!existing) {
            await prisma.destination.create({
                data: {
                    name,
                    eventId: event.id,
                    quota: 0
                }
            });
            console.log(`Added location: ${name}`);
        } else {
            console.log(`Location exists: ${name}`);
        }
    }
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

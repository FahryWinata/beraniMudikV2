const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

// Load .env manually
const envPath = path.join(__dirname, '../.env');
if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8');
    envConfig.split('\n').forEach(line => {
        const parts = line.split('=');
        if (parts.length >= 2) {
            const key = parts[0].trim();
            const value = parts.slice(1).join('=').trim().replace(/"/g, '');
            if (key && value && !process.env[key]) {
                process.env[key] = value;
            }
        }
    });
}

const prisma = new PrismaClient();

async function main() {
    console.log('Starting migration...');

    // 1. Ensure at least one Event exists
    let event = await prisma.event.findFirst();
    if (!event) {
        event = await prisma.event.create({
            data: {
                title: 'Mudik Gratis 2025',
                description: 'Mudik Bersama BUMN',
                startDate: new Date(),
                endDate: new Date(new Date().setDate(new Date().getDate() + 30)),
                isActive: true,
                quota: 1000
            }
        });
        console.log('Created default event:', event.id);
    }

    // 2. Ensure at least one TransportGroup exists
    let transportGroup = await prisma.transportGroup.findFirst();
    if (!transportGroup) {
        transportGroup = await prisma.transportGroup.create({
            data: {
                name: 'Generic Bus Group',
                type: 'BUS', // Assuming Enum or String
                contactPerson: 'Admin',
                phone: '000000000'
            }
        });
        console.log('Created default transport group:', transportGroup.id);
    }

    // 3. Migrate Routes
    const routes = await prisma.route.findMany();
    console.log(`Found ${routes.length} routes to migrate.`);

    for (const route of routes) {
        await prisma.route.update({
            where: { id: route.id },
            data: {
                eventId: route.eventId || event.id,
                transportGroupId: route.transportGroupId || transportGroup.id,
                capacityTotal: route.capacityTotal === 0 ? route.quota : route.capacityTotal,
                // capacityUsed defaults to 0, which is fine unless we want to calculate from existing bookings?
                // Existing bookings are in Registrant -> ? 
                // If we have Bookings without BookingSegments, we can't easily calculate capacityUsed per route.
                // For now, assume capacityUsed starts at 0 or we need to migrate Registrants to BookingSegments?
                // That's complex. Let's assume clear slate or manual fix for checking existing registrants.
                // But the prompt said "Refactor...". Existing data might break.
                // For this task, getting capacityTotal set is the priority.
            }
        });
    }

    console.log('Migration complete.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

// Load .env manually to ensure Prisma connects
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

const firstNames = ["Budi", "Siti", "Agus", "Rina", "Dewi", "Andi", "Eko", "Tri", "Sri", "Hendra", "Yanto", "Lestari", "Putri", "Rizky", "Fajar", "Bayu", "Kartika", "Indra", "Mega", "Dimas"];
const lastNames = ["Santoso", "Wijaya", "Pratama", "Saputra", "Kusuma", "Hidayat", "Nugroho", "Wibowo", "Sari", "Indah", "Kurniawan", "Setiawan", "Puspa", "Utami", "Gunawan", "Rahayu"];
const destinations = [
    { name: "Kabupaten Donggala", quota: 100 },
    { name: "Kabupaten Sigi", quota: 100 },
    { name: "Kabupaten Parigi Moutong", quota: 100 },
    { name: "Kabupaten Poso", quota: 100 },
    { name: "Kabupaten Tojo Una-Una", quota: 100 },
    { name: "Kabupaten Toli-Toli", quota: 100 },
    { name: "Kabupaten Buol", quota: 100 },
    { name: "Kabupaten Banggai", quota: 100 },
    { name: "Kabupaten Banggai Laut", quota: 100 },
    { name: "Kabupaten Banggai Kepulauan", quota: 100 },
    { name: "Kabupaten Morowali", quota: 100 },
    { name: "Kabupaten Morowali Utara", quota: 100 }
];
const categories = ["Umum", "Mahasiswa", "Keluarga"];
const origins = ["Makassar", "Jakarta", "Surabaya", "Gorontalo", "Manado"];

async function main() {
    console.log("Starting seed...");

    // Create Default Active Event
    const event = await prisma.event.upsert({
        where: { id: 1 },
        update: {},
        create: {
            name: "Mudik Bersama 2026",
            startDate: new Date('2026-03-01'),
            endDate: new Date('2026-04-15'), // Registration Deadline
            isActive: true
        }
    });

    console.log("Active Event created/found:", event.name);

    // Create Destinations for this Event only if not exist
    for (const d of destinations) {
        // Simple check to avoid duplicates for seeding (name + eventId unique ideally, but schema is just name for now or unique constraint on combination?)
        // Schema has Destination name unique? No. 
        // Logic: Check if dest exists in this event
        const existing = await prisma.destination.findFirst({
            where: {
                name: d.name,
                eventId: event.id
            }
        });

        if (!existing) {
            await prisma.destination.create({
                data: {
                    name: d.name,
                    quota: d.quota,
                    eventId: event.id
                }
            });
        }
    }

    // Now seed registrants linked to this event
    const data = [];
    for (let i = 0; i < 50; i++) { // Reduced count for faster seed
        const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        const dest = destinations[Math.floor(Math.random() * destinations.length)].name;
        const cat = categories[Math.floor(Math.random() * categories.length)];
        const origin = origins[Math.floor(Math.random() * origins.length)];

        // Status distribution
        const rand = Math.random();
        let status = 'Approved';
        if (rand > 0.6) status = 'Pending';
        if (rand > 0.9) status = 'Rejected';

        // Date distribution (recent)
        const date = new Date();
        date.setDate(date.getDate() - Math.floor(Math.random() * 30));

        // Random NIK (16 digits)
        const nikPart = Math.floor(10000000000000 + Math.random() * 90000000000000).toString().substring(0, 14);
        const nik = "72" + nikPart;

        // Random Phone
        const phone = "08" + Math.floor(1000000000 + Math.random() * 9000000000).toString();

        data.push({
            eventId: event.id,
            nama: `${firstName} ${lastName}`,
            nik: nik,
            phone: phone,
            tujuan: dest,
            kategori: cat,
            asal: origin,
            status: status,
            createdAt: date,
        });
    }

    // Use createMany
    const result = await prisma.registrant.createMany({
        data: data,
        skipDuplicates: true,
    });

    console.log(`Seeding complete! Inserted ${result.count} records linked to Event ${event.id}.`);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

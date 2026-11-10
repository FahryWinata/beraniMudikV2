const fs = require('fs');
const path = require('path');

const mode = process.argv[2]; // 'local' or 'supabase'
const envPath = path.join(__dirname, '..', '.env');

if (!['local', 'supabase'].includes(mode)) {
    console.error('Usage: node scripts/switch-db.js [local|supabase]');
    process.exit(1);
}

const sourceFile = mode === 'local' ? '.env.local-db' : '.env.supabase';
const sourcePath = path.join(__dirname, '..', sourceFile);

if (!fs.existsSync(sourcePath)) {
    console.error(`Error: Source file ${sourceFile} not found!`);
    if (mode === 'local') {
        console.log('Please create .env.local-db with your local database credentials.');
    }
    process.exit(1);
}

try {
    const envContent = fs.readFileSync(sourcePath, 'utf8');
    fs.writeFileSync(envPath, envContent);
    console.log(`✅ Switched to ${mode.toUpperCase()} database successfully!`);
    console.log(`Loaded config from: ${sourceFile}`);
} catch (error) {
    console.error('Error switching database:', error);
    process.exit(1);
}

import { openDatabase } from './index.ts'
import { seed } from './seed.ts'

const db = openDatabase();

try {
    const created = await seed(
        db,
        process.env.SEED_USERNAME || '',
        process.env.SEED_PASSWORD || ''
    );

    console.log(
        created
            ? 'Manager created successfully.'
            : 'Manager already exists.'
    );
} finally {
    db.close();
}
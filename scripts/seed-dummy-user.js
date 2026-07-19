import { db } from '../src/config/db.js';
import { users } from '../src/db/schema.js';

async function main() {
  try {
    await db.insert(users).values({
      id: 'dummy-user-id',
      email: 'dummy@example.com',
      passwordHash: 'fakehash',
      name: 'Dummy User'
    });
    console.log('Dummy user inserted successfully!');
  } catch (e) {
    if (e.message.includes('UNIQUE constraint failed')) {
      console.log('Dummy user already exists!');
    } else {
      console.error(e);
    }
  }
  process.exit(0);
}

main();

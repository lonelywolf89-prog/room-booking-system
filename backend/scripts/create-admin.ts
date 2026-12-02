import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { isEmail } from 'class-validator';
import { hashPassword } from '../src/auth/password.js';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Run this command interactively in the VS Code terminal.');
  }
  if (await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } })) {
    throw new Error('An admin already exists. This setup command will not replace it.');
  }

  // Suppress readline output while entering passwords; never place them in shell arguments.
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!hidden) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  rl.on('SIGINT', () => rl.close());
  async function secret(prompt: string): Promise<string> {
    process.stdout.write(prompt);
    hidden = true;
    try {
      return await rl.question('');
    } finally {
      hidden = false;
      process.stdout.write('\n');
    }
  }

  try {
    const username = (await rl.question('Admin username: ')).trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      throw new Error('Username must be 3–32 characters: letters, numbers, dots, underscores or hyphens.');
    }
    const name = (await rl.question('Admin name: ')).trim();
    const email = (await rl.question('Admin email: ')).trim().toLowerCase();
    if (!name || name.length > 100) throw new Error('Name must contain 1 to 100 characters.');
    if (!isEmail(email)) throw new Error('Enter a valid email address.');
    const password = await secret('Password (15–128 characters, input hidden): ');
    const confirmation = await secret('Confirm password (input hidden): ');
    if (password !== confirmation) throw new Error('Passwords do not match. Run the command again.');
    const passwordHash = await hashPassword(password);

    await prisma.$transaction(async (tx) => {
      // Recheck inside a serializable transaction to prevent simultaneous first-admin creation.
      if (await tx.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } })) {
        throw new Error('An admin already exists. No account was changed.');
      }
      await tx.user.create({
        data: { username, name, email, passwordHash, role: 'ADMIN', mustChangePassword: false },
        select: { id: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    console.log('Admin account created successfully. Login functionality is the next step.');
  } finally {
    rl.close();
  }
}

main().catch((error: unknown) => {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(error.code === 'P2002'
      ? 'That username or email already belongs to an account. No account was changed.'
      : `Database operation failed (${error.code}). Check the database and retry.`);
  } else if (error instanceof Prisma.PrismaClientInitializationError) {
    console.error('Cannot connect to the database. Check PostgreSQL and DATABASE_URL.');
  } else {
    console.error(error instanceof Error ? error.message : 'Admin setup failed.');
  }
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$disconnect();
});

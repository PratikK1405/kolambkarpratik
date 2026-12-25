/**
 * Recovery CLI: reset the admin password from a machine with DB access.
 * Usage: npm run admin:reset-password
 * The new password is read from stdin with echo disabled and is never accepted
 * as a command-line argument.
 */
import readline from 'readline';
import argon2 from 'argon2';
import dotenv from 'dotenv';
import { prisma } from '../lib/prisma';
import { ARGON2_OPTIONS } from '../lib/password';
import { env } from '../config/env';
import { writeAudit } from '../services/audit';

dotenv.config();

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const stdin = process.stdin as NodeJS.ReadStream & { isTTY?: boolean };
    process.stdout.write(question);
    const onData = (char: Buffer) => {
      const text = char.toString();
      if (text === '\n' || text === '\r' || text === '\u0004') {
        process.stdout.write('\n');
      } else if (text === '\u0003') {
        process.exit(1);
      } else {
        // Keep terminal output free of the typed password.
        readline.clearLine(process.stdout, 0);
        readline.cursorTo(process.stdout, 0);
        process.stdout.write(question);
      }
    };
    if (stdin.isTTY) stdin.on('data', onData);
    rl.question('', (answer) => {
      if (stdin.isTTY) stdin.off('data', onData);
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  const newPassword = await promptHidden('New admin password (min 12 characters): ');
  if (newPassword.length < 12 || newPassword.length > 200) {
    throw new Error('Password must be 12-200 characters');
  }
  const admin = await prisma.adminUser.findUnique({ where: { email: env.ADMIN_EMAIL } });
  if (!admin) throw new Error(`Admin account ${env.ADMIN_EMAIL} was not found`);

  const passwordHash = await argon2.hash(newPassword, ARGON2_OPTIONS);
  await prisma.$transaction([
    prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    }),
    prisma.refreshToken.updateMany({
      where: { adminUserId: admin.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  await writeAudit({
    adminUserId: admin.id,
    action: 'auth.password.reset_cli',
    entityType: 'AdminUser',
    entityId: admin.id,
  });
  console.log('Password reset. All refresh tokens were revoked.');
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

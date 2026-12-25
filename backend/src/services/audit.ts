import type { Request } from 'express';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';

interface AuditInput {
  adminUserId: string;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Append an audit entry. An audit failure is logged and never misreported as
 * a success; the caller's mutation still completed, so this is best-effort.
 */
export async function writeAudit(input: AuditInput): Promise<boolean> {
  try {
    await prisma.auditLog.create({
      data: {
        adminUserId: input.adminUserId,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        ipAddress: input.ipAddress ?? null,
        metadata: (input.metadata ?? undefined) as never,
      },
    });
    return true;
  } catch (error) {
    logger.error({ err: (error as Error).message, action: input.action }, 'Audit write failed');
    return false;
  }
}

export function requestIp(req: Request): string | null {
  return req.ip || req.socket.remoteAddress || null;
}

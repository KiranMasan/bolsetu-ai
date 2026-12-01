import { db } from "@/database/db";
import { uid } from "@/lib/utils";

export async function logAudit(action: string, entity: string, entityId: string, details: string) {
  await db.auditLogs.add({ id: uid(), action, entity, entityId, details, createdAt: new Date().toISOString() });
}

export async function queueSync(entity: string, operation: string, payload: unknown) {
  await db.syncQueue.add({
    id: uid(), entity, operation, payload: JSON.stringify(payload), status: "pending", retries: 0, createdAt: new Date().toISOString(),
  });
}

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin, getClientIp, requireCsrf } from '@/lib/api-guard';
import { auditLog, getUserById } from '@/lib/auth';
import { getSession } from '@/lib/session';

export interface CrudHandlers<T> {
  list: () => Promise<T[]>;
  create: (data: Record<string, unknown>) => Promise<T>;
  update: (id: string, data: Record<string, unknown>) => Promise<T | null>;
  remove: (id: string) => Promise<boolean>;
  schema: z.ZodType<Record<string, unknown>>;
  resourceType: string;
  /**
   * Optional transform applied to the validated payload before it is stored.
   * It must only transform the keys that are present in `data`.
   */
  transform?: (data: Record<string, unknown>) => Record<string, unknown>;
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function createCrudRoutes<T extends { id: string }>(handlers: CrudHandlers<T>) {
  const { list, create, update, remove, schema, resourceType, transform } = handlers;

  // `schema` is typed as a generic ZodType, but `.partial()`/`.safeParse()` are
  // only available on a zod object. Cast to a ZodObject so the update path can
  // work with partial validation.
  const objectSchema = schema as z.ZodObject<Record<string, z.ZodTypeAny>>;

  async function currentUserId(): Promise<string | null> {
    const session = await getSession();
    if (!s¶»§q«^
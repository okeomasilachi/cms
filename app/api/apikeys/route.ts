import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth, generateApiKey, withRateLimit } from '@/lib/auth-utils';

const createApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  scopes: z.array(z.enum(['files:read', 'files:write', 'keys:manage'])).default(['files:read', 'files:write']),
  expiresAt: z.string().datetime().optional(),
  rateLimit: z.number().int().min(1).max(1000).default(300),
  quotaLimit: z.number().int().min(1).optional(),
});

export const GET = withRateLimit()(requireAuth(async (request: NextRequest, context) => {
  try {
    const apiKeys = await prisma.apiKey.findMany({
      where: { userId: context.user!.id },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        isActive: true,
        lastUsedAt: true,
        requestCount: true,
        rateLimit: true,
        quotaLimit: true,
        quotaUsed: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ apiKeys });
  } catch (error) {
    console.error('Failed to fetch API keys:', error);
    return NextResponse.json(
      { error: 'Failed to fetch API keys' },
      { status: 500 }
    );
  }
}));

export const POST = withRateLimit()(requireAuth(async (request: NextRequest, context) => {
  try {
    const body = await request.json();
    const data = createApiKeySchema.parse(body);

    // Check if user has reached API key limit
    const existingKeys = await prisma.apiKey.count({
      where: { userId: context.user!.id, isActive: true }
    });

    if (existingKeys >= 10) { // Limit to 10 active keys per user
      return NextResponse.json(
        { error: 'Maximum number of API keys reached (10)' },
        { status: 400 }
      );
    }

    const { key, hash, prefix } = await generateApiKey();

    const apiKey = await prisma.apiKey.create({
      data: {
        name: data.name,
        keyHash: hash,
        prefix,
        scopes: data.scopes,
        userId: context.user!.id,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        rateLimit: data.rateLimit,
        quotaLimit: data.quotaLimit,
      },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        isActive: true,
        rateLimit: true,
        quotaLimit: true,
        expiresAt: true,
        createdAt: true,
      }
    });

    return NextResponse.json({
      apiKey: {
        ...apiKey,
        key // Only return the plaintext key once, on creation
      }
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.issues },
        { status: 400 }
      );
    }

    console.error('Failed to create API key:', error);
    return NextResponse.json(
      { error: 'Failed to create API key' },
      { status: 500 }
    );
  }
}));
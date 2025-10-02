import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth, withRateLimit } from '@/lib/auth-utils';

const updateApiKeySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
  rateLimit: z.number().int().min(1).max(1000).optional(),
  quotaLimit: z.number().int().min(1).optional(),
});

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireAuth(async (req, context) => {
    try {
      const apiKey = await prisma.apiKey.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        },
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
        }
      });

      if (!apiKey) {
        return NextResponse.json(
          { error: 'API key not found' },
          { status: 404 }
        );
      }

      return NextResponse.json({ apiKey });
    } catch (error) {
      console.error('Failed to fetch API key:', error);
      return NextResponse.json(
        { error: 'Failed to fetch API key' },
        { status: 500 }
      );
    }
  }))(request);
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireAuth(async (req, context) => {
    try {
      const body = await req.json();
      const data = updateApiKeySchema.parse(body);

      const existingKey = await prisma.apiKey.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        }
      });

      if (!existingKey) {
        return NextResponse.json(
          { error: 'API key not found' },
          { status: 404 }
        );
      }

      const updatedApiKey = await prisma.apiKey.update({
        where: { id: params.id },
        data,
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
        }
      });

      return NextResponse.json({ apiKey: updatedApiKey });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: error.issues },
          { status: 400 }
        );
      }

      console.error('Failed to update API key:', error);
      return NextResponse.json(
        { error: 'Failed to update API key' },
        { status: 500 }
      );
    }
  }))(request);
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireAuth(async (req, context) => {
    try {
      const existingKey = await prisma.apiKey.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        }
      });

      if (!existingKey) {
        return NextResponse.json(
          { error: 'API key not found' },
          { status: 404 }
        );
      }

      await prisma.apiKey.delete({
        where: { id: params.id }
      });

      return NextResponse.json({ message: 'API key deleted successfully' });
    } catch (error) {
      console.error('Failed to delete API key:', error);
      return NextResponse.json(
        { error: 'Failed to delete API key' },
        { status: 500 }
      );
    }
  }))(request);
}
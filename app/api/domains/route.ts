import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth, withRateLimit } from '@/lib/auth-utils';
import { validateDomain, normalizeDomain, clearOriginsCache } from '@/lib/trusted-origins';

const createDomainSchema = z.object({
  domain: z.string().url('Must be a valid URL'),
  description: z.string().optional(),
});

const updateDomainSchema = z.object({
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

// List user's trusted domains
export const GET = withRateLimit()(requireAuth(async (request: NextRequest, context) => {
  try {
    const domains = await prisma.userDomain.findMany({
      where: { userId: context.user!.id },
      select: {
        id: true,
        domain: true,
        description: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ domains });
  } catch (error) {
    console.error('Failed to fetch user domains:', error);
    return NextResponse.json(
      { error: 'Failed to fetch domains' },
      { status: 500 }
    );
  }
}));

// Create a new trusted domain
export const POST = withRateLimit()(requireAuth(async (request: NextRequest, context) => {
  try {
    const body = await request.json();
    const data = createDomainSchema.parse(body);

    // Validate domain format
    const validation = validateDomain(data.domain);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    // Normalize domain
    const normalizedDomain = normalizeDomain(data.domain);

    // Check if domain already exists for this user
    const existingDomain = await prisma.userDomain.findUnique({
      where: {
        userId_domain: {
          userId: context.user!.id,
          domain: normalizedDomain,
        }
      }
    });

    if (existingDomain) {
      return NextResponse.json(
        { error: 'This domain is already added to your account' },
        { status: 400 }
      );
    }

    // Check domain limit per user (max 10 domains)
    const domainCount = await prisma.userDomain.count({
      where: { userId: context.user!.id }
    });

    if (domainCount >= 10) {
      return NextResponse.json(
        { error: 'Maximum number of domains reached (10 per user)' },
        { status: 400 }
      );
    }

    // Create the domain
    const domain = await prisma.userDomain.create({
      data: {
        domain: normalizedDomain,
        description: data.description,
        userId: context.user!.id,
      },
      select: {
        id: true,
        domain: true,
        description: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    // Clear cache so new domain takes effect immediately
    clearOriginsCache(context.user!.id);

    return NextResponse.json({ domain }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.issues },
        { status: 400 }
      );
    }

    console.error('Failed to create domain:', error);
    return NextResponse.json(
      { error: 'Failed to create domain' },
      { status: 500 }
    );
  }
}));
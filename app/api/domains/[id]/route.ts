import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth, withRateLimit } from '@/lib/auth-utils';
import { clearOriginsCache } from '@/lib/trusted-origins';

const updateDomainSchema = z.object({
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireAuth(async (req, context) => {
    try {
      const domain = await prisma.userDomain.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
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

      if (!domain) {
        return NextResponse.json(
          { error: 'Domain not found' },
          { status: 404 }
        );
      }

      return NextResponse.json({ domain });
    } catch (error) {
      console.error('Failed to fetch domain:', error);
      return NextResponse.json(
        { error: 'Failed to fetch domain' },
        { status: 500 }
      );
    }
  }))(request);
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireAuth(async (req, context) => {
    try {
      const body = await req.json();
      const data = updateDomainSchema.parse(body);

      const existingDomain = await prisma.userDomain.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        }
      });

      if (!existingDomain) {
        return NextResponse.json(
          { error: 'Domain not found' },
          { status: 404 }
        );
      }

      const updatedDomain = await prisma.userDomain.update({
        where: { id: params.id },
        data,
        select: {
          id: true,
          domain: true,
          description: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        }
      });

      // Clear cache when domain is updated
      clearOriginsCache(context.user!.id);

      return NextResponse.json({ domain: updatedDomain });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: error.issues },
          { status: 400 }
        );
      }

      console.error('Failed to update domain:', error);
      return NextResponse.json(
        { error: 'Failed to update domain' },
        { status: 500 }
      );
    }
  }))(request);
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireAuth(async (req, context) => {
    try {
      const existingDomain = await prisma.userDomain.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        }
      });

      if (!existingDomain) {
        return NextResponse.json(
          { error: 'Domain not found' },
          { status: 404 }
        );
      }

      await prisma.userDomain.delete({
        where: { id: params.id }
      });

      // Clear cache when domain is deleted
      clearOriginsCache(context.user!.id);

      return NextResponse.json({ message: 'Domain deleted successfully' });
    } catch (error) {
      console.error('Failed to delete domain:', error);
      return NextResponse.json(
        { error: 'Failed to delete domain' },
        { status: 500 }
      );
    }
  }))(request);
}
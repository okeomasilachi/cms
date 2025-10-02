import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { createServiceRoleClient } from '@/lib/supabase';
import { requireAuth, requireScope, withRateLimit } from '@/lib/auth-utils';

const updateFileSchema = z.object({
  filename: z.string().min(1).optional(),
  isPublic: z.boolean().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireScope(['files:read'])(async (req, context) => {
    try {
      const file = await prisma.file.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        },
        select: {
          id: true,
          filename: true,
          originalName: true,
          mimeType: true,
          size: true,
          path: true,
          url: true,
          isPublic: true,
          createdAt: true,
          metadata: true,
        }
      });

      if (!file) {
        return NextResponse.json(
          { error: 'File not found' },
          { status: 404 }
        );
      }

      // Generate signed download URL if needed
      let downloadUrl = file.url;
      if (!downloadUrl) {
        const supabase = createServiceRoleClient();
        const { data } = await supabase.storage
          .from('user-files')
          .createSignedUrl(file.path, 3600); // 1 hour expiry

        if (data?.signedUrl) {
          downloadUrl = data.signedUrl;
        }
      }

      return NextResponse.json({ 
        file: {
          ...file,
          downloadUrl
        }
      });
    } catch (error) {
      console.error('Failed to fetch file:', error);
      return NextResponse.json(
        { error: 'Failed to fetch file' },
        { status: 500 }
      );
    }
  }))(request);
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireScope(['files:write'])(async (req, context) => {
    try {
      const body = await req.json();
      const data = updateFileSchema.parse(body);

      const existingFile = await prisma.file.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        }
      });

      if (!existingFile) {
        return NextResponse.json(
          { error: 'File not found' },
          { status: 404 }
        );
      }

      const updatedFile = await prisma.file.update({
        where: { id: params.id },
        data,
        select: {
          id: true,
          filename: true,
          originalName: true,
          mimeType: true,
          size: true,
          path: true,
          url: true,
          isPublic: true,
          createdAt: true,
          metadata: true,
        }
      });

      return NextResponse.json({ file: updatedFile });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: error.issues },
          { status: 400 }
        );
      }

      console.error('Failed to update file:', error);
      return NextResponse.json(
        { error: 'Failed to update file' },
        { status: 500 }
      );
    }
  }))(request);
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  return withRateLimit()(requireScope(['files:write'])(async (req, context) => {
    try {
      const existingFile = await prisma.file.findFirst({
        where: { 
          id: params.id,
          userId: context.user!.id 
        }
      });

      if (!existingFile) {
        return NextResponse.json(
          { error: 'File not found' },
          { status: 404 }
        );
      }

      // Delete from Supabase storage
      const supabase = createServiceRoleClient();
      const { error: deleteError } = await supabase.storage
        .from('user-files')
        .remove([existingFile.path]);

      if (deleteError) {
        console.error('Failed to delete from storage:', deleteError);
        // Continue with database deletion even if storage deletion fails
      }

      // Delete from database
      await prisma.file.delete({
        where: { id: params.id }
      });

      return NextResponse.json({ message: 'File deleted successfully' });
    } catch (error) {
      console.error('Failed to delete file:', error);
      return NextResponse.json(
        { error: 'Failed to delete file' },
        { status: 500 }
      );
    }
  }))(request);
}
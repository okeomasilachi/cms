import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { createServiceRoleClient } from '@/lib/supabase';
import { requireAuth, requireScope, withRateLimit } from '@/lib/auth-utils';

const uploadFileSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
  size: z.number().int().min(1).max(5 * 1024 * 1024 * 1024), // 5GB max
  isPublic: z.boolean().default(false),
});

// Get signed upload URL
export const POST = withRateLimit()(requireScope(['files:write'])(async (request: NextRequest, context) => {
  try {
    const body = await request.json();
    const data = uploadFileSchema.parse(body);

    const supabase = createServiceRoleClient();
    
    // Generate unique file path
    const timestamp = Date.now();
    const randomId = crypto.randomUUID();
    const filePath = `${context.user!.id}/${timestamp}-${randomId}-${data.filename}`;

    // Get signed upload URL from Supabase
    const { data: uploadData, error } = await supabase.storage
      .from('user-files')
      .createSignedUploadUrl(filePath, {
        upsert: false,
      });

    if (error) {
      console.error('Supabase signed URL error:', error);
      return NextResponse.json(
        { error: 'Failed to generate upload URL' },
        { status: 500 }
      );
    }

    // Create file record in database
    const fileRecord = await prisma.file.create({
      data: {
        filename: data.filename,
        originalName: data.filename,
        mimeType: data.contentType,
        size: data.size,
        path: filePath,
        isPublic: data.isPublic,
        userId: context.user!.id,
        uploadedViaApiKeyId: context.apiKey?.id,
      },
    });

    return NextResponse.json({
      uploadUrl: uploadData.signedUrl,
      fileId: fileRecord.id,
      path: filePath,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.issues },
        { status: 400 }
      );
    }

    console.error('Failed to create upload URL:', error);
    return NextResponse.json(
      { error: 'Failed to create upload URL' },
      { status: 500 }
    );
  }
}));

// List user files
export const GET = withRateLimit()(requireScope(['files:read'])(async (request: NextRequest, context) => {
  try {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 100);
    const search = url.searchParams.get('search') || '';
    const isPublic = url.searchParams.get('public');

    const where: any = {
      userId: context.user!.id,
    };

    if (search) {
      where.OR = [
        { filename: { contains: search, mode: 'insensitive' } },
        { originalName: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (isPublic !== null) {
      where.isPublic = isPublic === 'true';
    }

    const [files, total] = await Promise.all([
      prisma.file.findMany({
        where,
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
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.file.count({ where }),
    ]);

    return NextResponse.json({
      files,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Failed to fetch files:', error);
    return NextResponse.json(
      { error: 'Failed to fetch files' },
      { status: 500 }
    );
  }
}));
import { z } from 'zod';

// Common validation schemas

// File validation
export const fileUploadSchema = z.object({
  filename: z.string()
    .min(1, 'Filename is required')
    .max(255, 'Filename too long')
    .regex(/^[^<>:"/\\|?*\x00-\x1f]+$/, 'Filename contains invalid characters'),
  contentType: z.string()
    .min(1, 'Content type is required')
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9!#$&\-\^_]*\/[a-zA-Z0-9][a-zA-Z0-9!#$&\-\^_.]*$/, 'Invalid content type'),
  size: z.number()
    .int('File size must be an integer')
    .min(1, 'File size must be greater than 0')
    .max(5 * 1024 * 1024 * 1024, 'File size cannot exceed 5GB'), // 5GB max
  isPublic: z.boolean().default(false),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// API Key validation
export const apiKeyCreateSchema = z.object({
  name: z.string()
    .min(1, 'Name is required')
    .max(100, 'Name too long')
    .regex(/^[a-zA-Z0-9\s\-_.]+$/, 'Name contains invalid characters'),
  scopes: z.array(z.enum(['files:read', 'files:write', 'keys:manage']))
    .min(1, 'At least one scope is required')
    .default(['files:read', 'files:write']),
  expiresAt: z.string()
    .datetime('Invalid date format')
    .optional()
    .refine((date) => {
      if (!date) return true;
      return new Date(date) > new Date();
    }, 'Expiration date must be in the future'),
  rateLimit: z.number()
    .int('Rate limit must be an integer')
    .min(1, 'Rate limit must be at least 1')
    .max(10000, 'Rate limit cannot exceed 10,000')
    .default(300),
  quotaLimit: z.number()
    .int('Quota limit must be an integer')
    .min(1, 'Quota limit must be at least 1')
    .optional(),
});

export const apiKeyUpdateSchema = z.object({
  name: z.string()
    .min(1, 'Name is required')
    .max(100, 'Name too long')
    .regex(/^[a-zA-Z0-9\s\-_.]+$/, 'Name contains invalid characters')
    .optional(),
  isActive: z.boolean().optional(),
  rateLimit: z.number()
    .int('Rate limit must be an integer')
    .min(1, 'Rate limit must be at least 1')
    .max(10000, 'Rate limit cannot exceed 10,000')
    .optional(),
  quotaLimit: z.number()
    .int('Quota limit must be an integer')
    .min(1, 'Quota limit must be at least 1')
    .optional(),
});

// Domain validation
export const domainCreateSchema = z.object({
  domain: z.string()
    .url('Must be a valid URL')
    .refine((url) => {
      try {
        const parsed = new URL(url);
        return ['http:', 'https:'].includes(parsed.protocol);
      } catch {
        return false;
      }
    }, 'Domain must use http:// or https://'),
  description: z.string()
    .max(500, 'Description too long')
    .optional(),
});

export const domainUpdateSchema = z.object({
  description: z.string()
    .max(500, 'Description too long')
    .optional(),
  isActive: z.boolean().optional(),
});

// File update validation
export const fileUpdateSchema = z.object({
  filename: z.string()
    .min(1, 'Filename is required')
    .max(255, 'Filename too long')
    .regex(/^[^<>:"/\\|?*\x00-\x1f]+$/, 'Filename contains invalid characters')
    .optional(),
  isPublic: z.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// Pagination validation
export const paginationSchema = z.object({
  page: z.string()
    .regex(/^\d+$/, 'Page must be a number')
    .transform(Number)
    .refine(n => n >= 1, 'Page must be at least 1')
    .default('1'),
  limit: z.string()
    .regex(/^\d+$/, 'Limit must be a number')
    .transform(Number)
    .refine(n => n >= 1 && n <= 100, 'Limit must be between 1 and 100')
    .default('20'),
  search: z.string()
    .max(100, 'Search term too long')
    .optional(),
  sort: z.enum(['createdAt', 'updatedAt', 'name', 'size'])
    .default('createdAt')
    .optional(),
  order: z.enum(['asc', 'desc'])
    .default('desc')
    .optional(),
});

// User registration/update validation
export const userRegistrationSchema = z.object({
  email: z.string()
    .email('Invalid email address')
    .max(254, 'Email too long'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
    ),
  name: z.string()
    .min(1, 'Name is required')
    .max(100, 'Name too long')
    .regex(/^[a-zA-Z\s\-']+$/, 'Name contains invalid characters'),
});

// Content type whitelist for file uploads
export const ALLOWED_CONTENT_TYPES = [
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  // Documents
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Text
  'text/plain',
  'text/csv',
  'application/json',
  'application/xml',
  'text/xml',
  // Archives
  'application/zip',
  'application/x-tar',
  'application/gzip',
  // Audio
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  // Video
  'video/mp4',
  'video/mpeg',
  'video/quicktime',
  'video/webm',
];

// Validate content type against whitelist
export function validateContentType(contentType: string): boolean {
  return ALLOWED_CONTENT_TYPES.includes(contentType.toLowerCase());
}

// Sanitize filename
export function sanitizeFilename(filename: string): string {
  // Remove or replace dangerous characters
  return filename
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\.+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .substring(0, 255);
}

// Validate file extension against content type
export function validateFileExtension(filename: string, contentType: string): boolean {
  const ext = filename.toLowerCase().split('.').pop();
  if (!ext) return false;
  
  const extensionMap: Record<string, string[]> = {
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
    'image/gif': ['gif'],
    'image/webp': ['webp'],
    'image/svg+xml': ['svg'],
    'application/pdf': ['pdf'],
    'text/plain': ['txt'],
    'text/csv': ['csv'],
    'application/json': ['json'],
    'application/zip': ['zip'],
    'audio/mpeg': ['mp3'],
    'video/mp4': ['mp4'],
  };
  
  const allowedExtensions = extensionMap[contentType.toLowerCase()];
  return allowedExtensions ? allowedExtensions.includes(ext) : true;
}
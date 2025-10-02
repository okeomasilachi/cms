import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { hash, verify } from 'argon2';
import { 
  AuthenticationError, 
  AuthorizationError, 
  RateLimitError,
  logError,
  handleApiError,
  generateRequestId
} from './error-utils';
import { z } from 'zod';

export interface AuthContext {
  user?: {
    id: string;
    email: string;
    name: string;
  };
  apiKey?: {
    id: string;
    userId: string;
    scopes: string[];
    name: string;
    rateLimit: number;
  };
  isAuthenticated: boolean;
  authMethod: 'session' | 'apikey' | 'none';
  requestId: string;
}

// Input validation schemas
const apiKeySchema = z.string()
  .min(16, 'API key must be at least 16 characters')
  .max(128, 'API key too long')
  .regex(/^[a-zA-Z0-9]+$/, 'API key contains invalid characters');

export async function getAuthContext(request: NextRequest): Promise<AuthContext> {
  const requestId = generateRequestId();
  
  // Check for API key authentication first
  const apiKeyHeader = request.headers.get('x-api-key') || 
                      request.headers.get('authorization')?.replace(/^(ApiKey|Bearer)\\s+/i, '');
  
  if (apiKeyHeader) {
    try {
      // Validate API key format
      const validatedKey = apiKeySchema.parse(apiKeyHeader);
      const apiKeyAuth = await validateApiKey(validatedKey, requestId);
      
      if (apiKeyAuth) {
        return {
          user: { 
            id: apiKeyAuth.userId, 
            email: apiKeyAuth.user.email, 
            name: apiKeyAuth.user.name 
          },
          apiKey: {
            id: apiKeyAuth.id,
            userId: apiKeyAuth.userId,
            scopes: apiKeyAuth.scopes,
            name: apiKeyAuth.name,
            rateLimit: apiKeyAuth.rateLimit,
          },
          isAuthenticated: true,
          authMethod: 'apikey',
          requestId
        };
      }
    } catch {
      // Log suspicious API key attempts
      logError(
        new Error('Invalid API key format attempted'),
        { 
          apiKeyPrefix: apiKeyHeader?.substring(0, 8),
          userAgent: request.headers.get('user-agent'),
          ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip')
        },
        requestId
      );
    }
  }

  // Check for session authentication
  try {
    const session = await auth.api.getSession({ 
      headers: await headers()
    });
    
    if (session?.user) {
      return {
        user: {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
        },
        isAuthenticated: true,
        authMethod: 'session',
        requestId
      };
    }
  } catch (error) {
    logError(
      error instanceof Error ? error : new Error('Session validation failed'),
      { operation: 'session_validation' },
      requestId
    );
  }

  return {
    isAuthenticated: false,
    authMethod: 'none',
    requestId
  };
}

async function validateApiKey(key: string, requestId: string) {
  if (!key || key.length < 16) return null;
  
  try {
    // Get prefix (first 8 characters)
    const prefix = key.substring(0, 8);
    
    // Find API key by prefix with additional security checks
    const apiKey = await prisma.apiKey.findFirst({
      where: {
        prefix,
        isActive: true,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } }
        ]
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            emailVerified: true
          }
        }
      }
    });

    if (!apiKey) {
      // Log failed API key attempts
      logError(
        new Error('API key not found or expired'),
        { prefix, operation: 'api_key_validation' },
        requestId
      );
      return null;
    }

    // Check if user account is verified (if email verification is enabled)
    if (process.env.BETTER_AUTH_REQUIRE_EMAIL_VERIFICATION === 'true' && !apiKey.user.emailVerified) {
      logError(
        new Error('API key belongs to unverified user'),
        { userId: apiKey.userId, prefix },
        requestId
      );
      return null;
    }

    // Verify the full key against the hash
    const isValid = await verify(apiKey.keyHash, key);
    if (!isValid) {
      // Log failed verification attempts (potential security issue)
      logError(
        new Error('API key hash verification failed'),
        { 
          prefix, 
          userId: apiKey.userId,
          operation: 'api_key_verification' 
        },
        requestId
      );
      return null;
    }

    // Update last used timestamp and request count in background
    // Don't await to avoid blocking the request
    prisma.apiKey.update({
      where: { id: apiKey.id },
      data: {
        lastUsedAt: new Date(),
        requestCount: { increment: 1 }
      }
    }).catch(error => {
      logError(
        error instanceof Error ? error : new Error('Failed to update API key usage'),
        { apiKeyId: apiKey.id },
        requestId
      );
    });

    return apiKey;
  } catch (error) {
    logError(
      error instanceof Error ? error : new Error('API key validation error'),
      { operation: 'api_key_validation' },
      requestId
    );
    return null;
  }
}

export function requireAuth(handler: (request: NextRequest, context: AuthContext) => Promise<NextResponse>) {
  return async (request: NextRequest) => {
    try {
      const context = await getAuthContext(request);
      
      if (!context.isAuthenticated) {
        throw new AuthenticationError();
      }

      return await handler(request, context);
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export function requireScope(scopes: string[]) {
  return function(handler: (request: NextRequest, context: AuthContext) => Promise<NextResponse>) {
    return async (request: NextRequest) => {
      try {
        const context = await getAuthContext(request);
        
        if (!context.isAuthenticated) {
          throw new AuthenticationError();
        }

        // For session auth, allow all operations
        if (context.authMethod === 'session') {
          return await handler(request, context);
        }

        // For API key auth, check scopes
        if (context.authMethod === 'apikey' && context.apiKey) {
          const hasRequiredScope = scopes.some(scope => 
            context.apiKey!.scopes.includes(scope)
          );

          if (!hasRequiredScope) {
            throw new AuthorizationError(
              `Insufficient permissions. Required scopes: ${scopes.join(', ')}`
            );
          }
        }

        return await handler(request, context);
      } catch (error) {
        return handleApiError(error);
      }
    };
  };
}

export async function generateApiKey(): Promise<{ key: string; hash: string; prefix: string }> {
  try {
    // Generate a cryptographically secure API key
    const key = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    
    // Use stronger hashing configuration for production
    const hashOptions = {
      memoryCost: 65536, // 64 MB
      timeCost: 3,
      parallelism: 4,
    };
    
    const keyHash = await hash(key, hashOptions);
    const prefix = key.substring(0, 8);
    
    return { key, hash: keyHash, prefix };
  } catch (error) {
    logError(
      error instanceof Error ? error : new Error('API key generation failed'),
      { operation: 'generate_api_key' }
    );
    throw new Error('Failed to generate API key');
  }
}

export function withRateLimit(windowMs: number = 60000, maxRequests?: number) {
  return function(handler: (request: NextRequest, context: AuthContext) => Promise<NextResponse>) {
    return async (request: NextRequest) => {
      let context: AuthContext | undefined;
      
      try {
        context = await getAuthContext(request);
        
        if (context.isAuthenticated) {
          const keyId = context.apiKey?.id || context.user?.id || 'anonymous';
          const keyType = context.apiKey ? 'api_key' : 'user';
          
          // Use API key specific rate limit if available, otherwise use default
          const requestLimit = maxRequests || context.apiKey?.rateLimit || 300;
          
          const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
          
          // Check current rate limit
          const existing = await prisma.rateLimitEntry.findUnique({
            where: {
              keyId_keyType_windowStart: {
                keyId,
                keyType,
                windowStart
              }
            }
          });

          if (existing && existing.requestCount >= requestLimit) {
            throw new RateLimitError(
              `Rate limit exceeded. Limit: ${requestLimit} requests per ${windowMs}ms`
            );
          }

          // Update rate limit counter
          await prisma.rateLimitEntry.upsert({
            where: {
              keyId_keyType_windowStart: {
                keyId,
                keyType,
                windowStart
              }
            },
            update: {
              requestCount: { increment: 1 }
            },
            create: {
              keyId,
              keyType,
              windowStart,
              requestCount: 1
            }
          });
        }

        return await handler(request, context);
      } catch (error) {
        return handleApiError(error, context?.requestId);
      }
    };
  };
}
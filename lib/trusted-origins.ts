import { prisma } from './prisma';

// Cache for trusted origins to avoid database hits on every request
const originsCache = new Map<string, { origins: string[]; expires: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Get all trusted origins from all active users
 * This includes both user-specific domains and the default from environment
 */
export async function getAllTrustedOrigins(): Promise<string[]> {
  const cacheKey = 'all_origins';
  const cached = originsCache.get(cacheKey);
  
  if (cached && Date.now() < cached.expires) {
    return cached.origins;
  }

  try {
    // Get all active user domains
    const userDomains = await prisma.userDomain.findMany({
      where: { isActive: true },
      select: { domain: true }
    });

    // Extract unique domains
    const origins = Array.from(new Set([
      // Default from environment
      process.env.BETTER_AUTH_URL || "http://localhost:3000",
      // User-specific domains
      ...userDomains.map((ud: { domain: string }) => ud.domain)
    ]));

    // Cache the result
    originsCache.set(cacheKey, {
      origins,
      expires: Date.now() + CACHE_TTL
    });

    return origins;
  } catch (error) {
    console.error('Failed to get trusted origins:', error);
    // Fallback to environment variable only
    return [process.env.BETTER_AUTH_URL || "http://localhost:3000"];
  }
}

/**
 * Get trusted origins for a specific user
 */
export async function getUserTrustedOrigins(userId: string): Promise<string[]> {
  const cacheKey = `user_${userId}`;
  const cached = originsCache.get(cacheKey);
  
  if (cached && Date.now() < cached.expires) {
    return cached.origins;
  }

  try {
    const userDomains = await prisma.userDomain.findMany({
      where: { 
        userId,
        isActive: true 
      },
      select: { domain: true }
    });

    const origins = [
      // Default from environment
      process.env.BETTER_AUTH_URL || "http://localhost:3000",
      // User-specific domains
      ...userDomains.map((ud: { domain: string }) => ud.domain)
    ];

    // Cache the result
    originsCache.set(cacheKey, {
      origins,
      expires: Date.now() + CACHE_TTL
    });

    return origins;
  } catch (error) {
    console.error(`Failed to get trusted origins for user ${userId}:`, error);
    return [process.env.BETTER_AUTH_URL || "http://localhost:3000"];
  }
}

/**
 * Clear cache for trusted origins (call after domain changes)
 */
export function clearOriginsCache(userId?: string): void {
  if (userId) {
    originsCache.delete(`user_${userId}`);
  }
  originsCache.delete('all_origins');
}

/**
 * Validate if a domain is properly formatted
 */
export function validateDomain(domain: string): { valid: boolean; error?: string } {
  try {
    const url = new URL(domain);
    
    // Must be http or https
    if (!['http:', 'https:'].includes(url.protocol)) {
      return { valid: false, error: 'Domain must use http:// or https://' };
    }

    // Must have a hostname
    if (!url.hostname) {
      return { valid: false, error: 'Invalid hostname' };
    }

    // Remove trailing slash for consistency
    const normalizedDomain = domain.replace(/\/$/, '');
    
    return { valid: true };
  } catch (error) {
    return { valid: false, error: 'Invalid URL format' };
  }
}

/**
 * Normalize domain for storage (remove trailing slash, etc.)
 */
export function normalizeDomain(domain: string): string {
  try {
    const url = new URL(domain);
    return `${url.protocol}//${url.host}`;
  } catch (error) {
    return domain;
  }
}
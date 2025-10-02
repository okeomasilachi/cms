import { PrismaClient } from '@prisma/client';
import { logError } from './error-utils';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Enhanced Prisma client with error handling and monitoring
function createPrismaClient() {
  const client = new PrismaClient({
    log: [
      { emit: 'event', level: 'error' },
      { emit: 'event', level: 'warn' },
      ...(process.env.NODE_ENV === 'development' 
        ? [{ emit: 'event' as const, level: 'query' as const }] 
        : []
      ),
    ],
    errorFormat: 'pretty',
  });

  // Error logging middleware
  client.$on('error', (e) => {
    logError(new Error(`Prisma Error: ${e.message}`), {
      target: e.target,
      timestamp: e.timestamp,
    });
  });

  client.$on('warn', (e) => {
    console.warn('Prisma Warning:', {
      message: e.message,
      target: e.target,
      timestamp: e.timestamp,
    });
  });

  if (process.env.NODE_ENV === 'development') {
    client.$on('query', (e) => {
      console.log('Prisma Query:', {
        query: e.query,
        params: e.params,
        duration: `${e.duration}ms`,
        timestamp: e.timestamp,
      });
    });
  }

  return client;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// Connection health check
export async function checkDatabaseConnection(): Promise<{
  healthy: boolean;
  latency?: number;
  error?: string;
}> {
  const start = Date.now();
  
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latency = Date.now() - start;
    
    return {
      healthy: true,
      latency,
    };
  } catch (error) {
    logError(
      error instanceof Error ? error : new Error('Database connection failed'),
      { operation: 'health_check' }
    );
    
    return {
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown database error',
    };
  }
}

// Graceful shutdown
export async function disconnectDatabase() {
  try {
    await prisma.$disconnect();
  } catch (error) {
    logError(
      error instanceof Error ? error : new Error('Database disconnect failed'),
      { operation: 'disconnect' }
    );
  }
}

// Process cleanup handlers
if (typeof process !== 'undefined') {
  process.on('beforeExit', disconnectDatabase);
  process.on('SIGINT', disconnectDatabase);
  process.on('SIGTERM', disconnectDatabase);
}
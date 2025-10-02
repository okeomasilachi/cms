import { NextResponse } from 'next/server';
import { checkDatabaseConnection } from '@/lib/prisma';
import { checkEnvHealth } from '@/lib/env-validation';
import { createServiceRoleClient } from '@/lib/supabase';

interface HealthStatus {
  status: 'healthy' | 'unhealthy';
  latency?: number;
  error?: string;
}

interface StorageStatus {
  status: 'healthy' | 'unhealthy';
  error?: string;
}

interface EnvironmentStatus {
  status: 'healthy' | 'unhealthy';
  issues?: string[];
}

interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version?: string;
  checks: {
    database: HealthStatus;
    environment: EnvironmentStatus;
    storage: StorageStatus;
  };
}

export async function GET() {
  const startTime = Date.now();
  
  try {
    // Check database health
    const dbHealth = await checkDatabaseConnection();
    
    // Check environment health
    const envHealth = checkEnvHealth();
    
    // Check Supabase storage health
    let storageHealth: StorageStatus = { status: 'healthy' };
    try {
      const supabase = createServiceRoleClient();
      const { error } = await supabase.storage.listBuckets();
      if (error) {
        storageHealth = { 
          status: 'unhealthy', 
          error: error.message 
        };
      }
    } catch (error) {
      storageHealth = { 
        status: 'unhealthy', 
        error: error instanceof Error ? error.message : 'Unknown storage error' 
      };
    }
    
    // Determine overall status
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    
    if (!dbHealth.healthy || storageHealth.status === 'unhealthy') {
      overallStatus = 'unhealthy';
    } else if (!envHealth.healthy) {
      overallStatus = 'degraded';
    }
    
    const healthResult: HealthCheckResult = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '0.1.0',
      checks: {
        database: {
          status: dbHealth.healthy ? 'healthy' : 'unhealthy',
          latency: dbHealth.latency,
          error: dbHealth.error,
        },
        environment: {
          status: envHealth.healthy ? 'healthy' : 'unhealthy',
          issues: envHealth.issues.length > 0 ? envHealth.issues : undefined,
        },
        storage: storageHealth,
      },
    };
    
    const statusCode = overallStatus === 'healthy' ? 200 : 
                      overallStatus === 'degraded' ? 200 : 503;
    
    return NextResponse.json(healthResult, { 
      status: statusCode,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Response-Time': `${Date.now() - startTime}ms`,
      },
    });
    
  } catch (err) {
    console.error('Health check failed:', err);
    
    const errorResult: HealthCheckResult = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      checks: {
        database: { status: 'unhealthy', error: 'Health check failed' },
        environment: { status: 'unhealthy', issues: ['Health check failed'] },
        storage: { status: 'unhealthy', error: 'Health check failed' },
      },
    };
    
    return NextResponse.json(errorResult, { 
      status: 503,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Response-Time': `${Date.now() - startTime}ms`,
      },
    });
  }
}
#!/usr/bin/env tsx

/**
 * Environment validation and health check script
 * Run this to validate your environment setup
 */

import { validateEnv } from '../lib/env-validation.js';
import { checkDatabaseConnection } from '../lib/prisma.js';

async function runHealthCheck() {
  console.log('🔍 Running ArgusCMS Health Check...\n');

  // Check environment variables
  console.log('📋 Environment Variables:');
  try {
    const env = validateEnv();
    console.log('✅ All required environment variables are present and valid');
    
    // Show non-sensitive config
    console.log(`   - Environment: ${env.NODE_ENV}`);
    console.log(`   - Better Auth URL: ${env.BETTER_AUTH_URL}`);
    console.log(`   - Supabase URL: ${env.NEXT_PUBLIC_SUPABASE_URL}`);
    console.log(`   - Google OAuth: ${env.GOOGLE_CLIENT_ID ? 'Configured' : 'Not configured'}`);
  } catch (error) {
    console.log('❌ Environment validation failed:');
    console.log(`   ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  }

  console.log('\n🗄️  Database Connection:');
  try {
    const dbHealth = await checkDatabaseConnection();
    if (dbHealth.healthy) {
      console.log(`✅ Database connection successful (${dbHealth.latency}ms)`);
    } else {
      console.log(`❌ Database connection failed: ${dbHealth.error}`);
      process.exit(1);
    }
  } catch (error) {
    console.log(`❌ Database check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  }

  console.log('\n🎉 All health checks passed! ArgusCMS is ready to run.');
  console.log('\nNext steps:');
  console.log('1. Run: npm run dev');
  console.log('2. Visit: http://localhost:3000');
  console.log('3. Check API health: http://localhost:3000/api/health');
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Health check interrupted');
  process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Run the health check
runHealthCheck().catch((error) => {
  console.error('❌ Health check failed:', error);
  process.exit(1);
});
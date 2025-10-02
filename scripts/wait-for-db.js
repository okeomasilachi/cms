#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */

/**
 * Wait for PostgreSQL database to be ready
 * This script polls the database until it's available
 */

const { PrismaClient } = require('@prisma/client');

const MAX_RETRIES = 30;
const RETRY_INTERVAL = 2000; // 2 seconds

async function waitForDatabase() {
  const prisma = new PrismaClient({
    log: ['error'],
  });

  console.log('🔄 Waiting for PostgreSQL database to be ready...');
  
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      console.log('✅ Database is ready!');
      await prisma.$disconnect();
      return;
    } catch (error) {
      console.log(`⏳ Attempt ${attempt}/${MAX_RETRIES} - Database not ready yet...`);
      
      if (attempt === MAX_RETRIES) {
        console.error('❌ Database failed to become ready after maximum retries');
        console.error('Error:', error.message);
        await prisma.$disconnect();
        process.exit(1);
      }
      
      await new Promise(resolve => setTimeout(resolve, RETRY_INTERVAL));
    }
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Database wait interrupted');
  process.exit(0);
});

waitForDatabase().catch((error) => {
  console.error('❌ Database wait script failed:', error);
  process.exit(1);
});

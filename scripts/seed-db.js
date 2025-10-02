#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */

/**
 * Database seeding script
 * Populates the database with initial data for development
 */

const { PrismaClient } = require('@prisma/client');
const { hash } = require('argon2');

const prisma = new PrismaClient();

async function seedDatabase() {
  console.log('🌱 Seeding database with initial data...');

  try {
    // Create a test user
    const testUser = await prisma.user.upsert({
      where: { email: 'admin@arguscms.local' },
      update: {},
      create: {
        id: 'test-user-id',
        email: 'admin@arguscms.local',
        name: 'ArgusCMS Admin',
        emailVerified: true,
      },
    });

    console.log('✅ Created test user:', testUser.email);

    // Create a test API key
    const testApiKey = 'testkey1234567890abcdef1234567890abcdef12345678';
    const hashedKey = await hash(testApiKey);
    
    const apiKey = await prisma.apiKey.upsert({
      where: { prefix: 'testkey1' },
      update: {},
      create: {
        name: 'Development API Key',
        keyHash: hashedKey,
        prefix: 'testkey1',
        scopes: ['files:read', 'files:write', 'keys:manage'],
        userId: testUser.id,
        rateLimit: 1000,
      },
    });

    console.log('✅ Created test API key with prefix:', apiKey.prefix);
    console.log('🔑 Test API Key:', testApiKey);

    // Create a test domain
    const domain = await prisma.userDomain.upsert({
      where: {
        userId_domain: {
          userId: testUser.id,
          domain: 'http://localhost:3000',
        },
      },
      update: {},
      create: {
        domain: 'http://localhost:3000',
        description: 'Local development domain',
        userId: testUser.id,
      },
    });

    console.log('✅ Created test domain:', domain.domain);

    console.log('\n🎉 Database seeded successfully!');
    console.log('\n📋 Development Credentials:');
    console.log('Email: admin@arguscms.local');
    console.log('API Key:', testApiKey);
    console.log('\n🚀 You can now start the application with: npm run dev');
    
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Database seeding interrupted');
  process.exit(0);
});

seedDatabase().catch((error) => {
  console.error('❌ Database seeding failed:', error);
  process.exit(1);
});

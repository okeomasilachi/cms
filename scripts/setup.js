#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */

/**
 * ArgusCMS Setup Script
 * Automated setup for local development with PostgreSQL
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(colors[color] + message + colors.reset);
}

function runCommand(command, description) {
  log(`\n🔄 ${description}...`, 'blue');
  try {
    execSync(command, { stdio: 'inherit' });
    log(`✅ ${description} completed`, 'green');
  } catch (error) {
    log(`❌ ${description} failed`, 'red');
    throw error;
  }
}

function checkRequirements() {
  log('\n🔍 Checking requirements...', 'blue');
  
  const requirements = [
    { command: 'node --version', name: 'Node.js' },
    { command: 'npm --version', name: 'npm' },
  ];

  for (const req of requirements) {
    try {
      execSync(req.command, { stdio: 'pipe' });
      log(`✅ ${req.name} is installed`, 'green');
    } catch {
      log(`❌ ${req.name} is not installed or not in PATH`, 'red');
      throw new Error(`Please install ${req.name} and try again`);
    }
  }
  
  // Check for PostgreSQL
  try {
    execSync('psql --version', { stdio: 'pipe' });
    log('✅ PostgreSQL is installed', 'green');
  } catch {
    log('❌ PostgreSQL is not installed', 'red');
    log('\n📦 To install PostgreSQL:', 'yellow');
    log('\nUbuntu/Debian:', 'cyan');
    log('  sudo apt update', 'blue');
    log('  sudo apt install postgresql postgresql-contrib', 'blue');
    log('\nCentOS/RHEL:', 'cyan');
    log('  sudo yum install postgresql-server postgresql-contrib', 'blue');
    log('  sudo postgresql-setup initdb', 'blue');
    log('\nArch Linux:', 'cyan');
    log('  sudo pacman -S postgresql', 'blue');
    log('  sudo -u postgres initdb -D /var/lib/postgres/data', 'blue');
    log('\nmacOS (Homebrew):', 'cyan');
    log('  brew install postgresql', 'blue');
    log('  brew services start postgresql', 'blue');
    log('\nAfter installation, restart this setup script.', 'yellow');
    throw new Error('PostgreSQL is required but not installed');
  }
}

function setupEnvironment() {
  log('\n📝 Setting up environment...', 'blue');
  
  const envPath = path.join(process.cwd(), '.env.local');
  const envExamplePath = path.join(process.cwd(), '.env.example');
  
  if (fs.existsSync(envPath)) {
    log('⚠️  .env.local already exists, skipping environment setup', 'yellow');
    return;
  }
  
  if (fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath);
    log('✅ Created .env.local from .env.example', 'green');
    log('⚠️  Please update .env.local with your Supabase credentials', 'yellow');
  } else {
    log('❌ .env.example not found', 'red');
  }
}

function generateSecrets() {
  log('\n🔐 Generating secure secrets...', 'blue');
  
  const envPath = path.join(process.cwd(), '.env.local');
  
  if (!fs.existsSync(envPath)) {
    log('❌ .env.local not found, cannot update secrets', 'red');
    return;
  }
  
  // Generate a secure random secret
  const crypto = require('crypto');
  const secret = crypto.randomBytes(32).toString('hex');
  
  let envContent = fs.readFileSync(envPath, 'utf8');
  envContent = envContent.replace(
    /BETTER_AUTH_SECRET=".*"/,
    `BETTER_AUTH_SECRET="${secret}"`
  );
  
  fs.writeFileSync(envPath, envContent);
  log('✅ Generated secure BETTER_AUTH_SECRET', 'green');
}

function setupLocalDatabase() {
  log('\n🗄️ Setting up local PostgreSQL database...', 'blue');
  
  try {
    // Check if PostgreSQL service is running
    try {
      execSync('pg_isready', { stdio: 'pipe' });
      log('✅ PostgreSQL service is running', 'green');
    } catch {
      log('⚠️  PostgreSQL service is not running, attempting to start...', 'yellow');
      
      // Try different methods to start PostgreSQL based on the system
      const startCommands = [
        'sudo systemctl start postgresql',
        'sudo service postgresql start',
        'brew services start postgresql',
        'sudo -u postgres pg_ctl start -D /var/lib/postgres/data'
      ];
      
      let started = false;
      for (const cmd of startCommands) {
        try {
          execSync(cmd, { stdio: 'pipe' });
          // Wait a moment for service to start
          execSync('sleep 2', { stdio: 'pipe' });
          execSync('pg_isready', { stdio: 'pipe' });
          log('✅ PostgreSQL service started', 'green');
          started = true;
          break;
        } catch {
          // Try next command
        }
      }
      
      if (!started) {
        log('❌ Could not start PostgreSQL service automatically', 'red');
        log('Please start PostgreSQL manually and run setup again:', 'yellow');
        log('  sudo systemctl start postgresql  # or', 'blue');
        log('  sudo service postgresql start   # or', 'blue');
        log('  brew services start postgresql  # macOS', 'blue');
        throw new Error('PostgreSQL service is not running');
      }
    }
    
    // Create database and user
    log('📝 Creating database and user...', 'blue');
    
    const dbCommands = [
      `CREATE USER arguscms_user WITH PASSWORD 'arguscms_password';`,
      `CREATE DATABASE arguscms OWNER arguscms_user;`,
      `GRANT ALL PRIVILEGES ON DATABASE arguscms TO arguscms_user;`,
      `ALTER USER arguscms_user CREATEDB;`
    ];
    
    for (const cmd of dbCommands) {
      try {
        // Try as postgres user first, then as current user
        try {
          execSync(`sudo -u postgres psql -c "${cmd}"`, { stdio: 'pipe' });
        } catch {
          execSync(`psql -c "${cmd}"`, { stdio: 'pipe' });
        }
      } catch (error) {
        // Ignore errors for commands that might fail if already exists
        if (!error.message.includes('already exists')) {
          log(`⚠️  Warning: ${cmd} failed, but continuing...`, 'yellow');
        }
      }
    }
    
    log('✅ Database setup completed', 'green');
    
  } catch (error) {
    log('❌ Database setup failed:', 'red');
    log(error.message, 'red');
    throw error;
  }
}

async function main() {
  log('\n🚀 ArgusCMS Local Setup', 'cyan');
  log('====================', 'cyan');
  
  try {
    // Check requirements
    checkRequirements();
    
    // Setup environment
    setupEnvironment();
    generateSecrets();
    
    // Install dependencies
    runCommand('npm install', 'Installing dependencies');
    
    // Setup local PostgreSQL database
    setupLocalDatabase();
    
    // Generate Prisma client
    runCommand('npm run db:generate', 'Generating Prisma client');
    
    // Run migrations
    runCommand('npm run db:migrate', 'Running database migrations');
    
    // Seed database
    runCommand('npm run db:seed', 'Seeding database with test data');
    
    // Run health check
    runCommand('npm run health-check', 'Running health check');
    
    log('\n🎉 Setup completed successfully!', 'green');
    log('\n📋 What\'s next:', 'cyan');
    log('1. Update .env.local with your Supabase credentials', 'yellow');
    log('2. Start the development server: npm run dev', 'blue');
    log('3. Open http://localhost:3000 in your browser', 'blue');
    log('4. Access pgAdmin at http://localhost:8080 (optional)', 'blue');
    
    log('\n🔑 Test credentials created:', 'cyan');
    log('• Email: admin@arguscms.local', 'magenta');
    log('• API Key: testkey1234567890abcdef1234567890abcdef12345678', 'magenta');
    
    log('\n📚 Useful commands:', 'cyan');
    log('• npm run dev         - Start development server', 'blue');
    log('• npm run db:studio   - Open Prisma Studio', 'blue');
    log('• npm run pgadmin     - Start pgAdmin', 'blue');
    log('• npm run health-check - Check system health', 'blue');
    
  } catch (error) {
    log('\n❌ Setup failed:', 'red');
    log(error.message, 'red');
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  log('\n👋 Setup interrupted', 'yellow');
  process.exit(0);
});

main().catch((error) => {
  log('\n❌ Setup script failed:', 'red');
  console.error(error);
  process.exit(1);
});
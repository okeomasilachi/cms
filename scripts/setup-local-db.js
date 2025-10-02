#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */

/**
 * Local PostgreSQL Database Setup Script
 * Sets up a local PostgreSQL database for ArgusCMS
 */

const { execSync } = require('child_process');

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(colors[color] + message + colors.reset);
}

function setupLocalDatabase() {
  log('\n🗄️ Setting up local PostgreSQL database...', 'blue');
  
  try {
    // Check if PostgreSQL service is running
    log('🔍 Checking PostgreSQL service status...', 'blue');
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
          log(`🔄 Trying: ${cmd}`, 'blue');
          execSync(cmd, { stdio: 'pipe' });
          // Wait a moment for service to start
          execSync('sleep 3', { stdio: 'pipe' });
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
        log('\n📋 Please start PostgreSQL manually:', 'yellow');
        log('  sudo systemctl start postgresql  # Ubuntu/Debian/CentOS', 'cyan');
        log('  sudo service postgresql start   # Alternative', 'cyan');
        log('  brew services start postgresql  # macOS', 'cyan');
        log('\nThen run this script again.', 'yellow');
        throw new Error('PostgreSQL service is not running');
      }
    }
    
    // Create database and user
    log('👤 Creating database user and database...', 'blue');
    
    const setupCommands = [
      {
        sql: "SELECT 1 FROM pg_roles WHERE rolname='arguscms_user'",
        createSql: "CREATE USER arguscms_user WITH PASSWORD 'arguscms_password'",
        description: 'database user'
      },
      {
        sql: "SELECT 1 FROM pg_database WHERE datname='arguscms'",
        createSql: "CREATE DATABASE arguscms OWNER arguscms_user",
        description: 'database'
      }
    ];
    
    for (const { sql, createSql, description } of setupCommands) {
      try {
        // Check if already exists
        let exists = false;
        try {
          const result = execSync(`sudo -u postgres psql -t -c "${sql}"`, { stdio: 'pipe' }).toString();
          exists = result.trim().length > 0;
        } catch {
          try {
            const result = execSync(`psql -t -c "${sql}"`, { stdio: 'pipe' }).toString();
            exists = result.trim().length > 0;
          } catch {
            // Assume doesn't exist
          }
        }
        
        if (exists) {
          log(`✅ ${description} already exists`, 'green');
        } else {
          // Create the resource
          try {
            execSync(`sudo -u postgres psql -c "${createSql}"`, { stdio: 'pipe' });
          } catch {
            execSync(`psql -c "${createSql}"`, { stdio: 'pipe' });
          }
          log(`✅ Created ${description}`, 'green');
        }
      } catch (error) {
        log(`⚠️  Warning: Could not create ${description}: ${error.message}`, 'yellow');
      }
    }
    
    // Grant privileges
    log('🔑 Setting up database permissions...', 'blue');
    const privilegeCommands = [
      "GRANT ALL PRIVILEGES ON DATABASE arguscms TO arguscms_user;",
      "ALTER USER arguscms_user CREATEDB;"
    ];
    
    for (const cmd of privilegeCommands) {
      try {
        try {
          execSync(`sudo -u postgres psql -c "${cmd}"`, { stdio: 'pipe' });
        } catch {
          execSync(`psql -c "${cmd}"`, { stdio: 'pipe' });
        }
      } catch (error) {
        log(`⚠️  Warning: Privilege command failed: ${error.message}`, 'yellow');
      }
    }
    
    // Test connection
    log('🔍 Testing database connection...', 'blue');
    try {
      execSync('psql -h localhost -U arguscms_user -d arguscms -c "SELECT 1;"', { 
        stdio: 'pipe',
        env: { ...process.env, PGPASSWORD: 'arguscms_password' }
      });
      log('✅ Database connection test successful', 'green');
    } catch {
      log('❌ Database connection test failed', 'red');
      log('This might be due to authentication configuration.', 'yellow');
      log('You may need to configure pg_hba.conf for local connections.', 'yellow');
    }
    
    log('✅ Local PostgreSQL database setup completed', 'green');
    
  } catch (error) {
    log('❌ Database setup failed:', 'red');
    log(error.message, 'red');
    
    log('\n📚 Troubleshooting tips:', 'yellow');
    log('1. Make sure PostgreSQL is installed:', 'cyan');
    log('   sudo apt install postgresql postgresql-contrib  # Ubuntu/Debian', 'blue');
    log('   brew install postgresql  # macOS', 'blue');
    log('\n2. Start PostgreSQL service:', 'cyan');
    log('   sudo systemctl start postgresql', 'blue');
    log('\n3. Check service status:', 'cyan');
    log('   sudo systemctl status postgresql', 'blue');
    log('\n4. For authentication issues, you may need to edit pg_hba.conf', 'cyan');
    
    throw error;
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  log('\n👋 Database setup interrupted', 'yellow');
  process.exit(0);
});

setupLocalDatabase().catch((error) => {
  console.error('❌ Database setup script failed:', error.message);
  process.exit(1);
});
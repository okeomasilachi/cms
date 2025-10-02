# Local Development Setup with PostgreSQL

This guide will help you set up ArgusCMS with a local PostgreSQL database installation.

## Prerequisites

- [Node.js](https://nodejs.org/) 20.x or later
- [PostgreSQL](https://www.postgresql.org/download/) 12+ 
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)

## PostgreSQL Installation

### Ubuntu/Debian
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### CentOS/RHEL
```bash
sudo yum install postgresql-server postgresql-contrib
sudo postgresql-setup initdb
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### macOS (Homebrew)
```bash
brew install postgresql
brew services start postgresql
```

### Arch Linux
```bash
sudo pacman -S postgresql
sudo -u postgres initdb -D /var/lib/postgres/data
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

## Quick Start

1. **Clone and install dependencies:**
   ```bash
   git clone <repository-url>
   cd cms
   npm install
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` and update the following required fields:
   - `BETTER_AUTH_SECRET`: Generate a random 32+ character string
   - `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase anon key
   - `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role key

3. **Set up local PostgreSQL database:**
   ```bash
   npm run setup
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Visit [http://localhost:3000](http://localhost:3000)

## Database Management

### Available Commands

```bash
# Database lifecycle
npm run db:start          # Start PostgreSQL service
npm run db:stop           # Stop PostgreSQL service
npm run db:restart        # Restart PostgreSQL service
npm run db:logs           # View PostgreSQL logs
npm run db:status         # Check database status

# Database operations
npm run db:migrate        # Run Prisma migrations
npm run db:migrate:reset  # Reset database and run all migrations
npm run db:push           # Push schema changes without migrations
npm run db:generate       # Generate Prisma client
npm run db:studio         # Open Prisma Studio
npm run db:seed           # Seed database with test data

# Manual database setup (if needed)
npm run db:setup          # Set up local database
```

### Database Administration

**Prisma Studio (Recommended):**
```bash
npm run db:studio
```
Access at [http://localhost:5555](http://localhost:5555)

**Command Line Access:**
```bash
# Connect to database
psql -h localhost -U arguscms_user -d arguscms

# Or with password prompt
PGPASSWORD=arguscms_password psql -h localhost -U arguscms_user -d arguscms
```

## Database Configuration

### Local PostgreSQL Details

- **Host**: localhost
- **Port**: 5432
- **Database**: arguscms
- **Username**: arguscms_user
- **Password**: arguscms_password
- **Connection URL**: `postgresql://arguscms_user:arguscms_password@localhost:5432/arguscms`

### Data Storage

Data is stored in the local PostgreSQL installation:
- **Data Directory**: `/var/lib/postgresql/data` (Linux) or `/usr/local/var/postgres` (macOS)
- **Configuration**: `/etc/postgresql/*/main/` (Linux) or `/usr/local/var/postgres` (macOS)

## Development Workflow

### Daily Development

1. **Start your day:**
   ```bash
   npm run db:start
   npm run dev
   ```

2. **Make database schema changes:**
   - Edit `prisma/schema.prisma`
   - Run migrations: `npm run db:migrate`
   - Generate client: `npm run db:generate`

3. **Reset database if needed:**
   ```bash
   npm run db:migrate:reset
   npm run db:seed
   ```

### Testing with Seeded Data

After running `npm run db:seed`, you'll have:

- **Test User**:
  - Email: admin@arguscms.local
  - ID: test-user-id

- **Test API Key**: `testkey1234567890abcdef1234567890abcdef12345678`
  - Prefix: testkey1
  - Scopes: files:read, files:write, keys:manage
  - Rate limit: 1000 requests/minute

- **Test Domain**: http://localhost:3000

### Health Checks

```bash
# Check system health
npm run health-check

# Check database status
npm run db:status

# Test API health endpoint
curl http://localhost:3000/api/health
```

## Troubleshooting

### Database Connection Issues

1. **Check if PostgreSQL is running:**
   ```bash
   sudo systemctl status postgresql  # Linux
   brew services list | grep postgresql  # macOS
   ```

2. **Start PostgreSQL service:**
   ```bash
   sudo systemctl start postgresql  # Linux
   brew services start postgresql  # macOS
   ```

3. **Check PostgreSQL logs:**
   ```bash
   sudo journalctl -u postgresql -f  # Linux systemd
   tail -f /var/log/postgresql/postgresql-*.log  # Linux
   tail -f /usr/local/var/log/postgres.log  # macOS
   ```

### Authentication Issues

If you get authentication errors, you may need to configure PostgreSQL:

1. **Edit pg_hba.conf** (usually in `/etc/postgresql/*/main/` or `/usr/local/var/postgres/`):
   ```
   # Add this line for local development
   local   all             arguscms_user                           md5
   host    all             arguscms_user   127.0.0.1/32          md5
   ```

2. **Restart PostgreSQL:**
   ```bash
   sudo systemctl restart postgresql
   ```

### Port Conflicts

If port 5432 is already in use:

1. **Check what's using the port:**
   ```bash
   sudo lsof -i :5432
   ```

2. **Change PostgreSQL port** (edit `postgresql.conf`):
   ```
   port = 5433
   ```

3. **Update DATABASE_URL** in `.env.local`:
   ```
   DATABASE_URL="postgresql://arguscms_user:arguscms_password@localhost:5433/arguscms"
   ```

### Clean Reset

To completely reset the database:

```bash
# Drop and recreate database
sudo -u postgres psql -c "DROP DATABASE IF EXISTS arguscms;"
sudo -u postgres psql -c "DROP USER IF EXISTS arguscms_user;"

# Re-run setup
npm run setup
```

## Production Considerations

For production deployment:

1. **Use a managed PostgreSQL service** (AWS RDS, Google Cloud SQL, etc.)
2. **Update environment variables** with production database credentials
3. **Enable SSL** in database connection
4. **Set up proper backup strategies**
5. **Configure monitoring and alerting**

For production DATABASE_URL format:
```
DATABASE_URL="postgresql://username:password@hostname:5432/database?sslmode=require"
```

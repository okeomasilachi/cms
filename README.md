# ArgusCMS - Content Management Platform

A production-ready Content Management Platform built with Next.js, Better Auth, Chakra UI, and Supabase.

## Features

### 🔐 Authentication
- **Better Auth** integration with email/password and social providers
- Secure session management with JWT tokens
- User registration and login with email verification
- Support for Google OAuth (configurable)

### 🔑 API Key Management
- Generate secure API keys with custom scopes
- Argon2 password hashing for API key security
- Rate limiting (300 requests/minute by default)
- Usage tracking and analytics
- Key expiration and revocation
- Scope-based permissions: `files:read`, `files:write`, `keys:manage`

### 📁 File Management
- **Supabase Storage** integration for file uploads
- Signed upload URLs for direct-to-storage uploads
- Support for files up to 5GB
- File metadata and organization
- Public/private file access controls
- File versioning and URL generation

### 🎨 Modern UI/UX
- **Chakra UI** components with responsive design
- Dark/light mode support
- Mobile-first responsive layout
- Real-time notifications and feedback
- Comprehensive admin dashboard

### 🔒 Security & Compliance
- Row Level Security (RLS) with Supabase
- Rate limiting and quota management
- Request logging and audit trails
- CORS configuration
- Environment-based configuration
- **Trusted domains** - User-configurable allowed origins for authentication

## Tech Stack

- **Frontend**: Next.js 15, TypeScript, Chakra UI
- **Authentication**: Better Auth with Prisma adapter
- **Database**: PostgreSQL (Supabase)
- **Storage**: Supabase Storage
- **ORM**: Prisma
- **Validation**: Zod
- **Security**: Argon2, JWT tokens

## Quick Start

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)
- [Node.js](https://nodejs.org/) 20.x or later
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)

### 1. Clone and Install

```bash
git clone <repository-url>
cd cms
npm install
```

### 2. Automated Setup (Recommended)

**One-command setup for local development:**

```bash
npm run setup
```

This command will:
- ✅ Check system requirements
- ✅ Set up environment variables
- ✅ Start PostgreSQL database with Docker
- ✅ Run database migrations
- ✅ Seed test data
- ✅ Perform health checks

After setup completes, start the development server:

```bash
npm run dev
```

### 3. Manual Setup (Alternative)

If you prefer manual setup or want to use Supabase:

### 2. Choose Your Database Setup

#### Option A: Local PostgreSQL (Recommended for Development)

**Quick start with Docker:**
```bash
cp .env.example .env.local
npm run db:setup
npm run db:seed
```

See [LOCAL_SETUP.md](./LOCAL_SETUP.md) for detailed local development instructions.

#### Option B: Supabase (Cloud Database)

**Environment Setup:**
```bash
cp .env.example .env.local
```

Required environment variables:

```env
# Database Configuration
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres"

# Better Auth Configuration
BETTER_AUTH_SECRET="your-random-secret-key-32-chars-minimum"
BETTER_AUTH_URL="http://localhost:3000"

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT-REF].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# Optional: Social Auth
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
```

### 3. Database Setup

**For local PostgreSQL:**
```bash
npm run db:setup  # Starts database and runs migrations
npm run db:seed   # Adds test data
```

**For Supabase:**
```bash
npx prisma generate
npx prisma migrate dev --name init
```

### 4. Run Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to access ArgusCMS.

### 5. Test Credentials

After running the setup, you can use these test credentials:

**Test User:**
- Email: admin@arguscms.local

**Test API Key:**
```
testkey1234567890abcdef1234567890abcdef12345678
```

### 6. Additional Services

**pgAdmin (Database Management):**
```bash
npm run pgadmin
```
Access at [http://localhost:8080](http://localhost:8080)
- Email: admin@arguscms.local
- Password: admin123

**Prisma Studio (Database Browser):**
```bash
npm run db:studio
```

## Database Management

### Local PostgreSQL Commands

```bash
# Database lifecycle
npm run db:start          # Start PostgreSQL container
npm run db:stop           # Stop PostgreSQL container
npm run db:restart        # Restart PostgreSQL container
npm run db:logs           # View PostgreSQL logs

# Database operations
npm run db:migrate        # Run Prisma migrations
npm run db:migrate:reset  # Reset database and run all migrations
npm run db:push           # Push schema changes without migrations
npm run db:generate       # Generate Prisma client
npm run db:studio         # Open Prisma Studio
npm run db:seed           # Seed database with test data

# Docker management
npm run docker:up         # Start all services (PostgreSQL + pgAdmin)
npm run docker:down       # Stop all services
npm run docker:clean      # Stop and remove all containers and volumes
```

### Database Configuration

**Local PostgreSQL:**
- Host: localhost
- Port: 5432
- Database: arguscms
- Username: arguscms_user
- Password: arguscms_password

See [LOCAL_SETUP.md](./LOCAL_SETUP.md) for detailed local development instructions.

## API Documentation

### Authentication

ArgusCMS supports two authentication methods:

#### 1. Session-based (Web Interface)
```typescript
// Login
POST /api/auth/sign-in
{
  "email": "user@example.com",
  "password": "password"
}

// Register
POST /api/auth/sign-up
{
  "email": "user@example.com",
  "password": "password",
  "name": "User Name"
}
```

#### 2. API Key-based (Programmatic)
```bash
# Include API key in headers
curl -H "x-api-key: your-api-key" https://your-domain.com/api/files
# OR
curl -H "Authorization: ApiKey your-api-key" https://your-domain.com/api/files
```

### API Endpoints

#### API Key Management

**List API Keys**
```bash
GET /api/apikeys
```

**Create API Key**
```bash
POST /api/apikeys
Content-Type: application/json

{
  "name": "My App API Key",
  "scopes": ["files:read", "files:write"],
  "rateLimit": 300,
  "expiresAt": "2024-12-31T23:59:59Z" // optional
}
```

**Update API Key**
```bash
PATCH /api/apikeys/{id}
Content-Type: application/json

{
  "name": "Updated Name",
  "isActive": true,
  "rateLimit": 500
}
```

**Delete API Key**
```bash
DELETE /api/apikeys/{id}
```

#### Trusted Domain Management

**List Trusted Domains**
```bash
GET /api/domains
```

**Add Trusted Domain**
```bash
POST /api/domains
Content-Type: application/json

{
  "domain": "https://myapp.com",
  "description": "Production website"
}
```

**Update Domain**
```bash
PATCH /api/domains/{id}
Content-Type: application/json

{
  "description": "Updated description",
  "isActive": true
}
```

**Delete Domain**
```bash
DELETE /api/domains/{id}
```

#### File Management

**Get Signed Upload URL**
```bash
POST /api/files
Content-Type: application/json
x-api-key: your-api-key

{
  "filename": "document.pdf",
  "contentType": "application/pdf",
  "size": 1024000,
  "isPublic": false
}

# Response
{
  "uploadUrl": "https://supabase-signed-url...",
  "fileId": "file-uuid",
  "path": "user-id/timestamp-uuid-filename"
}
```

**Upload File (to signed URL)**
```bash
PUT {uploadUrl}
Content-Type: application/pdf

[binary file data]
```

**List Files**
```bash
GET /api/files?page=1&limit=20&search=document&public=false
x-api-key: your-api-key
```

**Get File Details**
```bash
GET /api/files/{id}
x-api-key: your-api-key

# Response includes downloadUrl for accessing the file
```

**Update File Metadata**
```bash
PATCH /api/files/{id}
Content-Type: application/json
x-api-key: your-api-key

{
  "filename": "new-name.pdf",
  "isPublic": true,
  "metadata": {
    "category": "documents",
    "tags": ["important", "business"]
  }
}
```

**Delete File**
```bash
DELETE /api/files/{id}
x-api-key: your-api-key
```

## License

MIT License - see LICENSE file for details.

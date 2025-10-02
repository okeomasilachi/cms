-- ArgusCMS Database Initialization Script
-- This script sets up the initial database configuration

-- Create extensions that might be needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Set timezone
SET timezone = 'UTC';

-- Create a dedicated schema for ArgusCMS (optional)
-- CREATE SCHEMA IF NOT EXISTS arguscms;

-- Grant necessary permissions
GRANT ALL PRIVILEGES ON DATABASE arguscms TO arguscms_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO arguscms_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO arguscms_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO arguscms_user;

-- Set default privileges for future objects
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO arguscms_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO arguscms_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON FUNCTIONS TO arguscms_user;

-- Log the initialization
DO $$
BEGIN
    RAISE NOTICE 'ArgusCMS database initialized successfully at %', now();
END $$;

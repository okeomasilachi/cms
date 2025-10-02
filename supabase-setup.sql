-- ArgusCMS Supabase Setup
-- Run these SQL commands in your Supabase SQL editor

-- Create storage bucket for user files
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'user-files',
  'user-files',
  false,
  5368709120, -- 5GB limit
  ARRAY[
    'image/*',
    'video/*',
    'audio/*',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/*',
    'application/json',
    'application/zip',
    'application/x-zip-compressed'
  ]
);

-- RLS Policies for storage.objects
-- Allow users to upload files to their own directory
CREATE POLICY "Users can upload files to their own directory" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'user-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to view their own files
CREATE POLICY "Users can view their own files" ON storage.objects
FOR SELECT USING (
  bucket_id = 'user-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to update their own files
CREATE POLICY "Users can update their own files" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'user-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete their own files
CREATE POLICY "Users can delete their own files" ON storage.objects
FOR DELETE USING (
  bucket_id = 'user-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Enable RLS on storage.objects
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Function to get file size in human-readable format
CREATE OR REPLACE FUNCTION format_bytes(bytes BIGINT)
RETURNS TEXT AS $$
BEGIN
  IF bytes IS NULL THEN
    RETURN '0 B';
  END IF;
  
  IF bytes < 1024 THEN
    RETURN bytes || ' B';
  ELSIF bytes < 1024 * 1024 THEN
    RETURN ROUND(bytes / 1024.0, 2) || ' KB';
  ELSIF bytes < 1024 * 1024 * 1024 THEN
    RETURN ROUND(bytes / (1024.0 * 1024), 2) || ' MB';
  ELSE
    RETURN ROUND(bytes / (1024.0 * 1024 * 1024), 2) || ' GB';
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to clean up expired rate limit entries
CREATE OR REPLACE FUNCTION cleanup_expired_rate_limits()
RETURNS void AS $$
BEGIN
  DELETE FROM rate_limits 
  WHERE "windowStart" < NOW() - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;

-- Create a cron job to cleanup rate limits (requires pg_cron extension)
-- Note: This requires the pg_cron extension to be enabled in your Supabase project
-- You can enable it in the Supabase dashboard under Database > Extensions
/*
SELECT cron.schedule(
  'cleanup-rate-limits',
  '0 * * * *', -- Every hour
  'SELECT cleanup_expired_rate_limits();'
);
*/

-- Function to get user storage usage
CREATE OR REPLACE FUNCTION get_user_storage_usage(user_id_param TEXT)
RETURNS TABLE(
  total_files BIGINT,
  total_size BIGINT,
  total_size_formatted TEXT,
  public_files BIGINT,
  private_files BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_files,
    COALESCE(SUM(f.size), 0)::BIGINT as total_size,
    format_bytes(COALESCE(SUM(f.size), 0)::BIGINT) as total_size_formatted,
    COUNT(*) FILTER (WHERE f."isPublic" = true)::BIGINT as public_files,
    COUNT(*) FILTER (WHERE f."isPublic" = false)::BIGINT as private_files
  FROM files f
  WHERE f."userId" = user_id_param;
END;
$$ LANGUAGE plpgsql;

-- Function to get user API key statistics
CREATE OR REPLACE FUNCTION get_user_api_stats(user_id_param TEXT)
RETURNS TABLE(
  total_keys BIGINT,
  active_keys BIGINT,
  total_requests BIGINT,
  requests_this_month BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_keys,
    COUNT(*) FILTER (WHERE ak."isActive" = true)::BIGINT as active_keys,
    COALESCE(SUM(ak."requestCount"), 0)::BIGINT as total_requests,
    COALESCE(SUM(ak."requestCount") FILTER (WHERE ak."createdAt" >= date_trunc('month', CURRENT_DATE)), 0)::BIGINT as requests_this_month
  FROM api_keys ak
  WHERE ak."userId" = user_id_param;
END;
$$ LANGUAGE plpgsql;

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys("userId");
CREATE INDEX IF NOT EXISTS idx_api_keys_prefix ON api_keys("prefix");
CREATE INDEX IF NOT EXISTS idx_api_keys_active ON api_keys("isActive") WHERE "isActive" = true;
CREATE INDEX IF NOT EXISTS idx_files_user_id ON files("userId");
CREATE INDEX IF NOT EXISTS idx_files_created_at ON files("createdAt");
CREATE INDEX IF NOT EXISTS idx_files_public ON files("isPublic");
CREATE INDEX IF NOT EXISTS idx_rate_limits_lookup ON rate_limits("keyId", "keyType", "windowStart");
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits("windowStart");

-- Views for common queries
CREATE OR REPLACE VIEW user_dashboard_stats AS
SELECT 
  u.id as user_id,
  u.name,
  u.email,
  u."createdAt" as user_created_at,
  COALESCE(api_stats.total_keys, 0) as total_api_keys,
  COALESCE(api_stats.active_keys, 0) as active_api_keys,
  COALESCE(api_stats.total_requests, 0) as total_requests,
  COALESCE(api_stats.requests_this_month, 0) as requests_this_month,
  COALESCE(storage_stats.total_files, 0) as total_files,
  COALESCE(storage_stats.total_size, 0) as total_storage_bytes,
  COALESCE(storage_stats.total_size_formatted, '0 B') as total_storage_formatted,
  COALESCE(storage_stats.public_files, 0) as public_files,
  COALESCE(storage_stats.private_files, 0) as private_files
FROM users u
LEFT JOIN LATERAL get_user_api_stats(u.id) api_stats ON true
LEFT JOIN LATERAL get_user_storage_usage(u.id) storage_stats ON true;

-- Trigger to update file URLs for public files
CREATE OR REPLACE FUNCTION update_file_public_url()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW."isPublic" = true AND (OLD."isPublic" = false OR OLD."isPublic" IS NULL) THEN
    -- File became public, generate public URL
    NEW.url = 'https://' || current_setting('app.supabase_url', true) || '/storage/v1/object/public/user-files/' || NEW.path;
  ELSIF NEW."isPublic" = false AND OLD."isPublic" = true THEN
    -- File became private, remove public URL
    NEW.url = NULL;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_file_public_url
  BEFORE UPDATE ON files
  FOR EACH ROW
  EXECUTE FUNCTION update_file_public_url();

-- Example usage queries:

-- Get dashboard stats for a user
/*
SELECT * FROM user_dashboard_stats WHERE user_id = 'your-user-id';
*/

-- Get storage usage for a user
/*
SELECT * FROM get_user_storage_usage('your-user-id');
*/

-- Get API key stats for a user
/*
SELECT * FROM get_user_api_stats('your-user-id');
*/

-- Find large files
/*
SELECT 
  f.filename,
  f.size,
  format_bytes(f.size) as size_formatted,
  f."createdAt",
  u.email as owner_email
FROM files f
JOIN users u ON f."userId" = u.id
WHERE f.size > 100 * 1024 * 1024 -- Files larger than 100MB
ORDER BY f.size DESC;
*/

-- Find most active API keys
/*
SELECT 
  ak.name,
  ak."requestCount",
  ak."lastUsedAt",
  u.email as owner_email
FROM api_keys ak
JOIN users u ON ak."userId" = u.id
WHERE ak."isActive" = true
ORDER BY ak."requestCount" DESC
LIMIT 10;
*/

-- Clean up unused files (run carefully!)
/*
-- This query finds files that haven't been accessed in 90 days
-- Review before deleting!
SELECT 
  f.id,
  f.filename,
  f.path,
  f."createdAt",
  CASE 
    WHEN f."createdAt" < NOW() - INTERVAL '90 days' THEN 'old_file'
    ELSE 'recent_file'
  END as file_age
FROM files f
WHERE f."createdAt" < NOW() - INTERVAL '90 days'
ORDER BY f."createdAt" ASC;
*/
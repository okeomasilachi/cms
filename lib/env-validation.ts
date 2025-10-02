import { z } from 'zod';

// Environment variable schema for validation
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid database URL'),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: z.string().url('BETTER_AUTH_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
});

// Validate environment variables
export function validateEnv() {
  try {
    const env = envSchema.parse(process.env);
    
    // Additional validation logic
    if (env.GOOGLE_CLIENT_ID && !env.GOOGLE_CLIENT_SECRET) {
      throw new Error('GOOGLE_CLIENT_SECRET is required when GOOGLE_CLIENT_ID is provided');
    }
    
    if (env.GOOGLE_CLIENT_SECRET && !env.GOOGLE_CLIENT_ID) {
      throw new Error('GOOGLE_CLIENT_ID is required when GOOGLE_CLIENT_SECRET is provided');
    }
    
    return env;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues.map(issue => 
        `${issue.path.join('.')}: ${issue.message}`
      ).join('\n');
      
      throw new Error(
        `Environment validation failed:\n${missingVars}\n\n` +
        'Please check your .env.local file and ensure all required environment variables are set.'
      );
    }
    throw error;
  }
}

// Get validated environment variables
let validatedEnv: z.infer<typeof envSchema> | null = null;

export function getValidatedEnv() {
  if (!validatedEnv) {
    validatedEnv = validateEnv();
  }
  return validatedEnv;
}

// Check if all required environment variables are present
export function checkEnvHealth(): { healthy: boolean; issues: string[] } {
  const issues: string[] = [];
  
  try {
    validateEnv();
    return { healthy: true, issues: [] };
  } catch (error) {
    if (error instanceof Error) {
      issues.push(error.message);
    } else {
      issues.push('Unknown environment validation error');
    }
    return { healthy: false, issues };
  }
}
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

// Standard error response interface
export interface ErrorResponse {
  error: string;
  message?: string;
  details?: Record<string, unknown> | unknown[];
  code?: string;
  timestamp?: string;
  requestId?: string;
}

// Error severity levels
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

// Custom error class with additional metadata
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly severity: ErrorSeverity;
  public readonly isOperational: boolean;
  public readonly timestamp: Date;
  public readonly requestId?: string;

  constructor(
    message: string,
    statusCode: number = 500,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    isOperational: boolean = true
  ) {
    super(message);
    
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.severity = severity;
    this.isOperational = isOperational;
    this.timestamp = new Date();
    
    Error.captureStackTrace(this, this.constructor);
  }
}

// Common application errors
export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, ErrorSeverity.LOW);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication required') {
    super(message, 401, ErrorSeverity.MEDIUM);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Insufficient permissions') {
    super(message, 403, ErrorSeverity.MEDIUM);
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, ErrorSeverity.LOW);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, ErrorSeverity.MEDIUM);
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, ErrorSeverity.MEDIUM);
    this.name = 'RateLimitError';
  }
}

// Generate request ID for tracking
export function generateRequestId(): string {
  return crypto.randomUUID();
}

// Enhanced error logger
export function logError(
  error: Error,
  context?: Record<string, unknown>,
  requestId?: string
) {
  const logData = {
    timestamp: new Date().toISOString(),
    requestId,
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
      ...(error instanceof AppError && {
        statusCode: error.statusCode,
        severity: error.severity,
        isOperational: error.isOperational,
      }),
    },
    context,
  };

  // Log based on severity
  if (error instanceof AppError) {
    switch (error.severity) {
      case ErrorSeverity.LOW:
        console.log('Low severity error:', logData);
        break;
      case ErrorSeverity.MEDIUM:
        console.warn('Medium severity error:', logData);
        break;
      case ErrorSeverity.HIGH:
      case ErrorSeverity.CRITICAL:
        console.error('High/Critical severity error:', logData);
        break;
    }
  } else {
    console.error('Unhandled error:', logData);
  }

  // In production, send to external monitoring service
  if (process.env.NODE_ENV === 'production') {
    // TODO: Send to error tracking service (Sentry, DataDog, etc.)
  }
}

// Convert various error types to standardized API responses
export function handleApiError(
  error: unknown,
  requestId?: string
): NextResponse<ErrorResponse> {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: Record<string, unknown> | unknown[] | undefined = undefined;
  let code: string | undefined = undefined;

  // Log the error
  logError(error instanceof Error ? error : new Error(String(error)), undefined, requestId);

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.name;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = error.issues.map(issue => ({
      field: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    }));
    code = 'VALIDATION_ERROR';
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        statusCode = 409;
        message = 'A record with this data already exists';
        code = 'DUPLICATE_RECORD';
        break;
      case 'P2025':
        statusCode = 404;
        message = 'Record not found';
        code = 'RECORD_NOT_FOUND';
        break;
      case 'P2003':
        statusCode = 400;
        message = 'Foreign key constraint failed';
        code = 'FOREIGN_KEY_CONSTRAINT';
        break;
      default:
        statusCode = 500;
        message = 'Database error occurred';
        code = 'DATABASE_ERROR';
    }
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    message = 'Invalid data provided';
    code = 'VALIDATION_ERROR';
  } else if (error instanceof Error) {
    message = error.message;
    
    // Check for specific error patterns
    if (error.message.includes('ECONNREFUSED')) {
      statusCode = 503;
      message = 'Service temporarily unavailable';
      code = 'SERVICE_UNAVAILABLE';
    } else if (error.message.includes('timeout')) {
      statusCode = 504;
      message = 'Request timeout';
      code = 'TIMEOUT';
    }
  }

  const errorResponse: ErrorResponse = {
    error: message,
    code,
    timestamp: new Date().toISOString(),
    requestId,
  };

  if (details) {
    errorResponse.details = details;
  }

  return NextResponse.json(errorResponse, { status: statusCode });
}

// Async error wrapper for API routes
export function asyncErrorHandler<T = unknown>(
  handler: (request: Request, context?: T) => Promise<NextResponse>
) {
  return async (request: Request, context?: T) => {
    const requestId = generateRequestId();
    
    try {
      return await handler(request, context);
    } catch (error) {
      return handleApiError(error, requestId);
    }
  };
}

// Check if error is operational (expected) or programming error
export function isOperationalError(error: Error): boolean {
  if (error instanceof AppError) {
    return error.isOperational;
  }
  return false;
}
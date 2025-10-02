import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./prisma";
import { getAllTrustedOrigins } from "./trusted-origins";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Set to true in production
  },
  
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
  },
  
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
  },
  
  user: {
    changeEmail: {
      enabled: true,
      requireEmailVerification: false, // Set to true in production
    },
    deleteUser: {
      enabled: true,
    },
  },
  
  ratelimit: {
    enabled: true,
    window: 60, // 1 minute
    max: 100, // 100 requests per minute
  },
  
  advanced: {
    generateId: () => crypto.randomUUID(),
  },
  
  // Dynamic trusted origins that includes user-specific domains
  trustedOrigins: async () => {
    try {
      return await getAllTrustedOrigins();
    } catch (error) {
      console.error('Failed to get trusted origins, falling back to default:', error);
      return [process.env.BETTER_AUTH_URL || "http://localhost:3000"];
    }
  },
});
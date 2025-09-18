import { createClient } from '@base44/sdk';
// import { getAccessToken } from '@base44/sdk/utils/auth-utils';

// Create a client with authentication required
export const base44 = createClient({
  appId: "68c2bd4e393a4fc4d3a75f43", 
  requiresAuth: true // Ensure authentication is required for all operations
});

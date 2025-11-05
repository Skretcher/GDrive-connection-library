import { google } from 'googleapis';
import { AuthOptions } from './types';

let authClient: any = null;

export function initGoogleAuth(options: AuthOptions): void {
  const { clientId, clientSecret, redirectUri } = options;

  authClient = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

  // For Node.js, you might need to set credentials from stored tokens
  // For browser, handle OAuth flow separately
}

export function getAuthClient() {
  if (!authClient) {
    throw new Error('Google Auth not initialized. Call initGoogleAuth first.');
  }
  return authClient;
}

export function setCredentials(tokens: any): void {
  if (!authClient) {
    throw new Error('Google Auth not initialized. Call initGoogleAuth first.');
  }
  authClient.setCredentials(tokens);
}

export function getAuthUrl(scopes: string[]): string {
  if (!authClient) {
    throw new Error('Google Auth not initialized. Call initGoogleAuth first.');
  }
  return authClient.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
  });
}

export async function getTokens(code: string): Promise<any> {
  if (!authClient) {
    throw new Error('Google Auth not initialized. Call initGoogleAuth first.');
  }
  const { tokens } = await authClient.getToken(code);
  return tokens;
}

export async function refreshAccessToken(): Promise<void> {
  if (!authClient) {
    throw new Error('Google Auth not initialized. Call initGoogleAuth first.');
  }
  try {
    const { credentials } = await authClient.refreshAccessToken();
    authClient.setCredentials(credentials);
  } catch (error) {
    throw new Error('Failed to refresh access token: ' + (error as Error).message);
  }
}

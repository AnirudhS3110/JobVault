// Runs before any test file imports application code, so env validation sees these values.
// These are non-secret placeholders for tests only.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/jobvault-test';
process.env.SESSION_SECRET = 'test-session-secret-at-least-32-characters-long';
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
process.env.GOOGLE_CALLBACK_URL = 'http://localhost:5000/api/auth/google/callback';
process.env.CLIENT_URL = 'http://localhost:5173';

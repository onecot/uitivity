/**
 * Test configuration. Runs before any module is imported, so `config/env.ts`
 * validates against these values instead of a developer's local `.env`.
 * dotenv never overwrites variables that already exist.
 */
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "mysql://root:pass@127.0.0.1:3306/uitivity_test";
process.env.JWT_SECRET = "test-secret-with-at-least-32-characters";
process.env.CORS_ORIGIN = "https://uitivity-test.vercel.app";

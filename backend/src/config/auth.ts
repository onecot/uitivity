/**
 * Auth constants that are deliberately not environment settings.
 *
 * Cost 10 matches the seed data and keeps login latency acceptable for this
 * project. It is the single place to change hashing cost or token lifetime.
 */
export const BCRYPT_COST = 10;
export const ACCESS_TOKEN_TTL = "1d" as const;
export const JWT_ALGORITHM = "HS256" as const;

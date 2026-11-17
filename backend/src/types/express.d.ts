import type { Role } from "../../generated/prisma/client.ts";

/**
 * Safe JWT claims attached by `authenticate`. Route handlers may use `auth`
 * only after that middleware has run.
 */
declare global {
  namespace Express {
    interface Request {
      auth?: {
        id: number;
        role: Role;
      };
    }
  }
}

export {};

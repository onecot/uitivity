import { z } from "zod";

export const registrationIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

export type RegistrationIdParams = z.infer<typeof registrationIdParamsSchema>;

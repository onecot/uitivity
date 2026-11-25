import { Router } from "express";
import {
  changePassword,
  getCurrentUser,
  loginUser,
  registerUser,
  updateProfile,
} from "../controllers/auth.controller.ts";
import { authenticate } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import {
  changePasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
} from "../validators/auth.ts";

export const authRouter = Router();

authRouter.post("/register", validate({ body: registerSchema }), registerUser);
authRouter.post("/login", validate({ body: loginSchema }), loginUser);
authRouter.get("/me", authenticate, getCurrentUser);
authRouter.patch(
  "/profile",
  authenticate,
  validate({ body: profileUpdateSchema }),
  updateProfile,
);
authRouter.post(
  "/password",
  authenticate,
  validate({ body: changePasswordSchema }),
  changePassword,
);

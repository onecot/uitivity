import { Router } from "express";
import { loginUser, registerUser } from "../controllers/auth.controller.ts";
import { validate } from "../middlewares/validate.ts";
import { loginSchema, registerSchema } from "../validators/auth.ts";

export const authRouter = Router();

authRouter.post("/register", validate({ body: registerSchema }), registerUser);
authRouter.post("/login", validate({ body: loginSchema }), loginUser);

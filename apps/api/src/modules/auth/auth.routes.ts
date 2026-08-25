import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { validateBody } from "../../middleware/validate";
import { loginSchema, signupSchema } from "./auth.schema";
import { loginHandler, signupHandler } from "./auth.controller";

export const authRouter = Router();

authRouter.post("/signup", validateBody(signupSchema), asyncHandler(signupHandler));
authRouter.post("/login", validateBody(loginSchema), asyncHandler(loginHandler));

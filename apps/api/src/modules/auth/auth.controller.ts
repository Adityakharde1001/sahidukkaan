import { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import * as authService from "./auth.service";

export async function signupHandler(req: Request, res: Response) {
  const result = await authService.signup(req.body, req.ip);
  res.status(201).json(result);
}

export async function loginHandler(req: Request, res: Response) {
  const result = await authService.login(req.body, req.ip);
  res.status(200).json(result);
}

export async function getMeHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await authService.getMe(req.user.userId);
  res.status(200).json(result);
}

export async function updateMeHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await authService.updateMe(req.user.userId, req.body, req.ip);
  res.status(200).json(result);
}

export async function changePasswordHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await authService.changePassword(req.user.userId, req.body, req.ip);
  res.status(200).json(result);
}

export async function logoutHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await authService.logout(req.user.userId, req.ip);
  res.status(200).json(result);
}

export async function capabilitiesHandler(_req: Request, res: Response) {
  res.json(authService.getAuthCapabilities());
}

export async function forgotPasswordHandler(req: Request, res: Response) {
  const result = await authService.requestPasswordReset(req.body, req.ip);
  res.status(200).json(result);
}

export async function resetPasswordHandler(req: Request, res: Response) {
  const result = await authService.resetPasswordWithToken(req.body, req.ip);
  res.status(200).json(result);
}

export async function otpRequestHandler(req: Request, res: Response) {
  const result = await authService.requestPhoneOtp(req.body, req.user?.userId, req.ip);
  res.status(200).json(result);
}

export async function otpVerifyHandler(req: Request, res: Response) {
  const result = await authService.verifyPhoneOtp(req.body, req.ip);
  res.status(200).json(result);
}

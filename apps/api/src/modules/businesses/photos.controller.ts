import { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import * as photosService from "./photos.service";

export async function uploadPhotosHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();

  const files = req.files as Express.Multer.File[];
  const caption = typeof req.body?.caption === "string" ? req.body.caption.trim() : undefined;

  const photos = await photosService.uploadBusinessPhotos(
    req.params.id,
    req.user.userId,
    req.user.roles,
    files,
    caption
  );

  res.status(201).json(photos);
}

export async function deletePhotoHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();

  const result = await photosService.deleteBusinessPhoto(
    req.params.id,
    req.params.photoId,
    req.user.userId,
    req.user.roles
  );

  res.json(result);
}

export async function setPrimaryPhotoHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();

  const photo = await photosService.setPrimaryBusinessPhoto(
    req.params.id,
    req.params.photoId,
    req.user.userId,
    req.user.roles
  );

  res.json(photo);
}

export async function listPhotosHandler(req: Request, res: Response) {
  const photos = await photosService.listBusinessPhotos(req.params.id, req.user);
  res.json(photos);
}


import { Request, Response } from "express";
import { VerificationStatus } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import {
  addMemberSchema,
  createBranchSchema,
  reviewDocumentSchema,
  updateBranchSchema,
  updateMemberSchema,
  uploadDocumentBodySchema,
} from "./businesses.schema";
import * as branchesService from "./branches.service";
import * as membersService from "./members.service";
import * as documentsService from "./documents.service";

export async function listBranchesHandler(req: Request, res: Response) {
  const branches = await branchesService.listBusinessBranches(req.params.id, req.user);
  res.json(branches);
}

export async function createBranchHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const parsed = createBranchSchema.parse(req.body);
  const created = await branchesService.createBusinessBranch(
    req.params.id,
    req.user.userId,
    req.user.roles,
    parsed,
    req.ip
  );
  res.status(201).json(created);
}

export async function updateBranchHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const parsed = updateBranchSchema.parse(req.body);
  const updated = await branchesService.updateBusinessBranch(
    req.params.id,
    req.params.branchId,
    req.user.userId,
    req.user.roles,
    parsed,
    req.ip
  );
  res.json(updated);
}

export async function deleteBranchHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await branchesService.deleteBusinessBranch(
    req.params.id,
    req.params.branchId,
    req.user.userId,
    req.user.roles,
    req.ip
  );
  res.json(result);
}

export async function listMembersHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const members = await membersService.listBusinessMembers(
    req.params.id,
    req.user.userId,
    req.user.roles
  );
  res.json(members);
}

export async function addMemberHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const parsed = addMemberSchema.parse(req.body);
  const member = await membersService.addBusinessMember(
    req.params.id,
    req.user.userId,
    req.user.roles,
    parsed,
    req.ip
  );
  res.status(201).json(member);
}

export async function updateMemberHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const parsed = updateMemberSchema.parse(req.body);
  const member = await membersService.updateBusinessMember(
    req.params.id,
    req.params.memberId,
    req.user.userId,
    req.user.roles,
    parsed,
    req.ip
  );
  res.json(member);
}

export async function removeMemberHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await membersService.removeBusinessMember(
    req.params.id,
    req.params.memberId,
    req.user.userId,
    req.user.roles,
    req.ip
  );
  res.json(result);
}

export async function listDocumentsHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const docs = await documentsService.listBusinessDocuments(
    req.params.id,
    req.user.userId,
    req.user.roles
  );
  res.json(docs);
}

export async function listAdminDocumentsHandler(req: Request, res: Response) {
  const raw = req.query.status as string | undefined;
  const status =
    raw === "PENDING" || raw === "VERIFIED" || raw === "REJECTED"
      ? (raw as VerificationStatus)
      : undefined;
  const docs = await documentsService.listAllAdminDocuments(status);
  res.json(docs);
}

export async function uploadDocumentHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const parsed = uploadDocumentBodySchema.parse(req.body);
  const doc = await documentsService.uploadBusinessDocument(
    req.params.id,
    req.user.userId,
    req.user.roles,
    req.file,
    parsed,
    req.ip
  );
  res.status(201).json(doc);
}

export async function deleteDocumentHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await documentsService.deleteBusinessDocument(
    req.params.id,
    req.params.docId,
    req.user.userId,
    req.user.roles,
    req.ip
  );
  res.json(result);
}

export async function reviewDocumentHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const parsed = reviewDocumentSchema.parse(req.body);
  const updated = await documentsService.reviewBusinessDocument(
    req.params.id,
    req.params.docId,
    req.user.userId,
    parsed,
    req.ip
  );
  res.json(updated);
}


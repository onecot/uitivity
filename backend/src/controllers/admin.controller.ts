import type { NextFunction, Request, Response } from "express";
import * as adminService from "../services/admin.service.ts";

export async function listClubsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const clubs = await adminService.listClubs(req.query.status as "PENDING");
    res.json({ data: clubs });
  } catch (error) {
    next(error);
  }
}

export async function getClubHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const club = await adminService.getClub(Number(req.params.id));
    res.json({ data: club });
  } catch (error) {
    next(error);
  }
}

export async function updateClubHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const club = await adminService.updateClub(Number(req.params.id), {
      status: req.body.status as "APPROVED" | "REJECTED" | undefined,
      logoUrl: req.body.logoUrl as string | null | undefined,
    });
    res.json({ data: club });
  } catch (error) {
    next(error);
  }
}

export async function assignClubMemberHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.assignClubMember(
      Number(req.params.id),
      String(req.body.email),
      req.body.position as "OWNER" | "OFFICER" | "MEMBER",
    );
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
}

export async function removeClubMemberHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await adminService.removeClubMember(Number(req.params.id), Number(req.params.userId));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function listDepartmentsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await adminService.listDepartments() });
  } catch (error) {
    next(error);
  }
}

export async function setDepartmentLogoHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.setDepartmentLogo(
      Number(req.params.id),
      req.body.logoUrl as string | null,
    );
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function assignStaffHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminService.assignStaff(Number(req.params.id), String(req.body.email));
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
}

export async function removeStaffHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await adminService.removeStaff(Number(req.params.id), Number(req.params.userId));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function listEventsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, total } = await adminService.listEvents({
      status: req.query.status as "PUBLISHED" | undefined,
      search: req.query.search as string | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    const limit = Number(req.query.limit ?? 20);
    res.json({
      data,
      meta: {
        page: Number(req.query.page ?? 1),
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listUsersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, total } = await adminService.listUsers({
      search: req.query.search as string | undefined,
      role: req.query.role as "STUDENT" | undefined,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
    });
    const limit = Number(req.query.limit ?? 20);
    res.json({
      data,
      meta: {
        page: Number(req.query.page ?? 1),
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createUserHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await adminService.createAccount(req.body);
    res.status(201).json({ data: user });
  } catch (error) {
    next(error);
  }
}

export async function setUserRoleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await adminService.setUserRole(
      Number(req.params.id),
      req.body.role,
      req.auth!.id,
    );
    res.json({ data: user });
  } catch (error) {
    next(error);
  }
}

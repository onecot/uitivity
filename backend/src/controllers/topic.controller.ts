import type { NextFunction, Request, Response } from "express";
import * as topicService from "../services/topic.service.ts";
import * as notificationService from "../services/notification.service.ts";

export async function listTagsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await topicService.listTags() });
  } catch (error) {
    next(error);
  }
}

export async function listDepartmentsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await topicService.listDepartments() });
  } catch (error) {
    next(error);
  }
}

export async function listClubsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await topicService.listClubs() });
  } catch (error) {
    next(error);
  }
}

export async function listFollowsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await topicService.listFollows(req.auth!.id) });
  } catch (error) {
    next(error);
  }
}

export async function followTagHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await topicService.followTag(req.auth!.id, Number(req.params.tagId));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function unfollowTagHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await topicService.unfollowTag(req.auth!.id, Number(req.params.tagId));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function followUnitHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await topicService.followUnit(
      req.auth!.id,
      req.params.type as "club" | "department",
      Number(req.params.id),
    );
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function unfollowUnitHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await topicService.unfollowUnit(
      req.auth!.id,
      req.params.type as "club" | "department",
      Number(req.params.id),
    );
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function notificationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await notificationService.feed(req.auth!.id) });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationsSeenHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await notificationService.markSeen(req.auth!.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function getNotificationSettingsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await notificationService.getSettings(req.auth!.id) });
  } catch (error) {
    next(error);
  }
}

export async function updateNotificationSettingsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    res.json({ data: await notificationService.updateSettings(req.auth!.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function adminCreateTagHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.status(201).json({ data: await topicService.createTag(req.body) });
  } catch (error) {
    next(error);
  }
}

export async function adminUpdateTagHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await topicService.updateTag(Number(req.params.id), req.body) });
  } catch (error) {
    next(error);
  }
}

export async function adminDeleteTagHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await topicService.deleteTag(Number(req.params.id));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

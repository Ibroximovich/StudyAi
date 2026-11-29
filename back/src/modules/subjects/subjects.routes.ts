import { Router } from 'express';
import { adminMiddleware } from '../../middlewares/admin.middleware.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  bulkImportQuestions,
  bulkImportQuestionsSchema,
  listActiveSubjects,
  listSubjectTopics,
} from './subjects.service.js';

export const subjectsRouter = Router();

subjectsRouter.use(authMiddleware);

subjectsRouter.get('/', async (_req, res, next) => {
  try {
    const subjects = await listActiveSubjects();
    res.json({
      success: true,
      data: subjects,
    });
  } catch (error) {
    next(error);
  }
});

subjectsRouter.get('/:subjectId/topics', async (req, res, next) => {
  try {
    const subjectId = req.params.subjectId;
    const data = await listSubjectTopics(subjectId ?? '', req.user!);
    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});

subjectsRouter.post(
  '/admin/import-questions',
  adminMiddleware,
  async (req, res, next) => {
    try {
      const input = bulkImportQuestionsSchema.parse(req.body);
      const result = await bulkImportQuestions(input);

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

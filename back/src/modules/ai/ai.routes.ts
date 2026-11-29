import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  explainQuestionSchema,
  explainQuestionWithAi,
  getAiQuota,
} from './ai.service.js';

export const aiRouter = Router();

aiRouter.use(authMiddleware);

aiRouter.get('/quota', async (req, res, next) => {
  try {
    const quota = await getAiQuota(req.user!);
    res.json({
      success: true,
      data: quota,
    });
  } catch (error) {
    next(error);
  }
});

aiRouter.post('/explain', async (req, res, next) => {
  try {
    const input = explainQuestionSchema.parse(req.body);
    const result = await explainQuestionWithAi(req.user!, input);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

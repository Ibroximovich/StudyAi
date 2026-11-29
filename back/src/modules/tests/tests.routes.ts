import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  getUserMistakes,
  startTestSchema,
  startTestSession,
  submitTestSchema,
  submitTestSession,
} from './tests.service.js';

export const testsRouter = Router();

testsRouter.use(authMiddleware);

testsRouter.post('/start', async (req, res, next) => {
  try {
    const input = startTestSchema.parse(req.body);
    const result = await startTestSession(req.user!, input);

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

testsRouter.post('/:sessionId/submit', async (req, res, next) => {
  try {
    const sessionId = req.params.sessionId ?? '';
    const input = submitTestSchema.parse(req.body);
    const result = await submitTestSession(req.user!, sessionId, input);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

testsRouter.get('/mistakes', async (req, res, next) => {
  try {
    const subjectId =
      typeof req.query.subjectId === 'string' && req.query.subjectId.trim().length > 0
        ? req.query.subjectId.trim()
        : undefined;

    const mistakes = await getUserMistakes(req.user!, subjectId);

    res.json({
      success: true,
      data: mistakes,
    });
  } catch (error) {
    next(error);
  }
});

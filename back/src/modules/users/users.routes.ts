import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  completeUserOnboarding,
  getUserStats,
  onboardingSchema,
  serializeUser,
} from './users.service.js';

export const usersRouter = Router();

usersRouter.use(authMiddleware);

usersRouter.get('/me', (req, res) => {
  res.json({
    success: true,
    data: serializeUser(req.user!),
  });
});

usersRouter.post('/onboarding', async (req, res, next) => {
  try {
    const input = onboardingSchema.parse(req.body);
    const updatedUser = await completeUserOnboarding(req.user!.id, input);

    res.json({
      success: true,
      data: updatedUser,
    });
  } catch (error) {
    next(error);
  }
});

usersRouter.get('/stats', async (req, res, next) => {
  try {
    const stats = await getUserStats(req.user!);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

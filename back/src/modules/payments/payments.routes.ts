import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  getUserPaymentHistory,
  listActivePlans,
  selectPaymentPlan,
  selectPlanSchema,
} from './payments.service.js';

export const paymentsRouter = Router();

paymentsRouter.use(authMiddleware);

paymentsRouter.get('/plans', async (_req, res, next) => {
  try {
    const plans = await listActivePlans();
    res.json({
      success: true,
      data: plans,
    });
  } catch (error) {
    next(error);
  }
});

paymentsRouter.post('/select-plan', async (req, res, next) => {
  try {
    const input = selectPlanSchema.parse(req.body);
    const result = await selectPaymentPlan(req.user!, input);

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

paymentsRouter.get('/my', async (req, res, next) => {
  try {
    const payments = await getUserPaymentHistory(req.user!.id);
    res.json({
      success: true,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
});

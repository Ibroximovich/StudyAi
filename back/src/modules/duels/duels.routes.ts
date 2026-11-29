import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  createDuel,
  createDuelSchema,
  getDuelByCode,
  getMyDuels,
  submitDuel,
  submitDuelSchema,
} from './duels.service.js';

export const duelsRouter = Router();

duelsRouter.use(authMiddleware);

duelsRouter.post('/', async (req, res, next) => {
  try {
    const input = createDuelSchema.parse(req.body);
    const result = await createDuel(req.user!, input.subjectSlug);

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

duelsRouter.get('/my', async (req, res, next) => {
  try {
    const duels = await getMyDuels(req.user!.id);
    res.json({
      success: true,
      data: duels,
    });
  } catch (error) {
    next(error);
  }
});

duelsRouter.get('/:code', async (req, res, next) => {
  try {
    const code = req.params.code ?? '';
    const data = await getDuelByCode(req.user!, code);

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});

duelsRouter.post('/:code/submit', async (req, res, next) => {
  try {
    const code = req.params.code ?? '';
    const input = submitDuelSchema.parse(req.body);
    const result = await submitDuel(req.user!, code, input);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

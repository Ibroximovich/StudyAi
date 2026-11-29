import { Router } from 'express';
import { aiRouter } from '../modules/ai/ai.routes.js';
import { duelsRouter } from '../modules/duels/duels.routes.js';
import { paymentsRouter } from '../modules/payments/payments.routes.js';
import { subjectsRouter } from '../modules/subjects/subjects.routes.js';
import { testsRouter } from '../modules/tests/tests.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';

export const apiRouter = Router();

apiRouter.use('/users', usersRouter);
apiRouter.use('/subjects', subjectsRouter);
apiRouter.use('/tests', testsRouter);
apiRouter.use('/ai', aiRouter);
apiRouter.use('/payments', paymentsRouter);
apiRouter.use('/duels', duelsRouter);

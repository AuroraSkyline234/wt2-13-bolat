import { Router } from 'express';
import * as rooms from '../controllers/rooms.controller.js';
import loadItem from '../middlewares/load-item.js';
import { calculate } from '../controllers/calculator.controller.js';
const router = Router();
router.use((req, res, next) => {
  res.locals.api = true;
  next();
});
router.get('/rooms', rooms.index);
router.get('/rooms/:id', loadItem, rooms.show);
router.get('/calculate', calculate);
export default router;

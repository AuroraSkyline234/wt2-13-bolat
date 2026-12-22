import { Router } from 'express';
import { calculate } from '../controllers/calculator.controller.js';
const router = Router();
router.get('/', calculate);
router.post('/', calculate);
export default router;

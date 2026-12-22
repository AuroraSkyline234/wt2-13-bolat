import { find } from '../services/rooms.service.js';
import notFound from './not-found.js';
export default async function loadItem(req, res, next) {
  req.item = await find(req.params.id);
  if (!req.item) return notFound(req, res, next);
  next();
}

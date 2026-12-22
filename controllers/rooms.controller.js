import * as service from '../services/rooms.service.js';
import notFound from '../middlewares/not-found.js';

export async function index(req, res) {
  const { rooms, filters } = await service.list(req.query);
  if (
    res.locals.api &&
    req.query.page === undefined &&
    req.query.limit === undefined
  )
    return res.json(rooms);
  const { page, limit } = filters;
  const items = rooms.slice((page - 1) * limit, page * limit);
  if (res.locals.api) return res.json(items);
  const link = (n) => '/rooms?' + new URLSearchParams({ ...filters, page: n });
  res.render('rooms/list', {
    title: 'Rooms',
    items,
    filters,
    link,
    total: rooms.length,
    types: service.types,
    sorts: service.sorts,
    message: req.query.msg === 'deleted' ? 'Room deleted.' : '',
  });
}
export function show(req, res) {
  if (res.locals.api) return res.json(req.item);
  const msg = req.query.msg;
  res.render('rooms/show', {
    title: 'Room ' + req.item.number,
    room: req.item,
    message:
      msg === 'created'
        ? 'Room created.'
        : msg === 'updated'
          ? 'Room updated.'
          : '',
  });
}
export function prepare(req, res, next) {
  const room = req.item;
  const values =
    req.method === 'POST'
      ? req.body || {}
      : room
        ? { ...room, amenities: room.amenities.join(', ') }
        : {};
  Object.assign(res.locals, {
    title: room ? 'Edit room' : 'Add room',
    formView: 'rooms/form',
    action: room ? '/rooms/' + room.id : '/rooms',
    values,
    schema: service.schema,
    errors: {},
    message: '',
  });
  next();
}
export function form(req, res) {
  res.render('rooms/form');
}
export async function save(req, res, next) {
  const room = await service.save(req.validated, req.item?.id);
  if (!room) return notFound(req, res, next);
  res.redirect(
    303,
    '/rooms/' + room.id + '?msg=' + (req.item ? 'updated' : 'created'),
  );
}
export async function remove(req, res, next) {
  if (!(await service.remove(req.item.id))) return notFound(req, res, next);
  res.redirect(303, '/rooms?msg=deleted');
}

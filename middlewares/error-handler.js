export default function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status =
    err.name === 'DuplicateRoom'
      ? 409
      : err.name === 'InvalidQuery'
        ? 400
        : err.status || 500;
  if (status >= 500) console.error(err.stack);
  const message =
    status >= 500 ? 'Something went wrong. Please try again.' : err.message;
  const errors = err.errors || {};
  res.status(status);
  if (req.originalUrl.startsWith('/api/')) {
    const error =
      {
        400: 'BadRequest',
        404: 'NotFound',
        409: 'Conflict',
        500: 'InternalServerError',
      }[status] || 'RequestError';
    return res.json({ error, message, ...(err.errors ? { errors } : {}) });
  }
  if (err.errors && res.locals.formView)
    return res.render(res.locals.formView, { message, errors });
  res.render('error', { title: 'Error ' + status, status, message });
}

export default function notFound(req, res, next) {
  next(
    Object.assign(
      new Error('The page or room you requested could not be found.'),
      { status: 404 },
    ),
  );
}

import { quote, record, history } from '../services/calculator.service.js';
export async function calculate(req, res, next) {
  const post = req.method === 'POST';
  const values = post ? req.body || {} : req.query;
  const api = res.locals.api;
  Object.assign(res.locals, {
    title: 'Stay calculator',
    formView: 'calculator',
    values,
    result: null,
    errors: {},
    message: '',
    history: [],
  });
  if (!api) res.locals.history = await history();
  if (!api && !post && !Object.keys(values).length)
    return res.render('calculator');
  const data = quote(values);
  if (data.errors)
    return next(
      Object.assign(new Error('Check your stay details.'), {
        status: 400,
        errors: data.errors,
      }),
    );
  if (api) return res.json(data.result);
  if (post) {
    await record(data.values, data.result);
    return res.redirect(
      303,
      '/calculator?' + new URLSearchParams({ ...data.values, msg: 'saved' }),
    );
  }
  res.render('calculator', {
    result: data.result,
    message: values.msg === 'saved' ? 'Calculation saved.' : '',
  });
}

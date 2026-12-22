export function validate(schema) {
  return (req, res, next) => {
    const errors = {},
      values = {};
    for (const [key, rule] of Object.entries(schema)) {
      const raw = req.body?.[key] ?? '';
      if (!['string', 'number'].includes(typeof raw)) {
        errors[key] = 'Enter one value.';
        continue;
      }
      const text = String(raw).trim();
      if (!text) {
        if (rule.required) errors[key] = 'This field is required.';
        continue;
      }
      let value = text;
      if (rule.type === 'number' || rule.type === 'integer') {
        value = Number(text);
        if (
          !Number.isFinite(value) ||
          !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)
        )
          errors[key] = 'Enter a number.';
        else if (rule.type === 'integer' && !Number.isInteger(value))
          errors[key] = 'Enter a whole number.';
      }
      if (rule.type === 'date') {
        const date = new Date(text);
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
          !Number.isFinite(date.getTime()) ||
          date.toISOString().slice(0, 10) !== text
        )
          errors[key] = 'Enter a valid date.';
      }
      if (rule.type === 'enum' && !rule.values.includes(text))
        errors[key] = 'Choose an available option.';
      const size = rule.type === 'string' ? text.length : value;
      if (!errors[key] && (size < rule.min || size > rule.max))
        errors[key] =
          'Allowed range: ' +
          (rule.min ?? 'any') +
          ' to ' +
          (rule.max ?? 'any') +
          (rule.type === 'string' ? ' characters.' : '.');
      values[key] = value;
    }
    if (Object.keys(errors).length)
      return next(
        Object.assign(new Error('Check the highlighted fields.'), {
          status: 400,
          errors,
        }),
      );
    req.validated = values;
    next();
  };
}

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

import { calculateStayPrice } from './lib/calculator.js';
import { validateStayInput, validateHistoryLimit } from './lib/validate.js';
import { appendHistory, getHistory, clearHistory } from './lib/storage.js';
import {
  PayloadTooLargeError,
  sendHtml,
  sendJson,
  parseQuery,
  readBody,
  escapeHtml,
} from './lib/http-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;

const STUDENT_NAME = 'Bolat Islam';
const STUDENT_ID = '254118';
const VARIANT_NUMBER = 13;
const DOMAIN_NAME = 'Hotel and Hostel Booking';

const CATEGORY_LABELS = {
  short: 'Short stay (1–2 nights)',
  standard: 'Standard stay (3–6 nights)',
  long_stay: 'Long stay (7+ nights, −10% discount)',
};

function formatMoney(value) {
  return `${Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} KZT`;
}

function renderLayout(title, contentHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <h1>Hotel &amp; Hostel Booking</h1>
      <nav>
        <a href="/">Calculator</a>
        <a href="/about">About</a>
      </nav>
    </div>
  </header>
  <main class="container">
    ${contentHtml}
  </main>
  <footer class="site-footer">
    <div class="container">
      ${STUDENT_NAME} · Student ID: ${STUDENT_ID} · Variant ${VARIANT_NUMBER} — ${DOMAIN_NAME}
    </div>
  </footer>
</body>
</html>`;
}

function renderFormWithErrors(raw, errors) {
  const errMsg = (field) =>
    errors[field]
      ? `<span class="field-error">${escapeHtml(errors[field])}</span>`
      : '';

  const selected = (field, val, defaultVal = '') => {
    const current = raw[field] !== undefined ? String(raw[field]).trim().toLowerCase() : defaultVal;
    return current === val ? 'selected' : '';
  };

  const errorList = Object.entries(errors)
    .map(([field, msg]) => `<li><strong>${escapeHtml(field)}:</strong> ${escapeHtml(msg)}</li>`)
    .join('');

  const content = `
    <section class="card">
      <h2>Stay Price Calculator</h2>
      <div class="error-banner">
        <strong>Please fix the following errors:</strong>
        <ul>${errorList}</ul>
      </div>

      <form action="/calculate" method="POST" class="calc-form">
        <div class="field">
          <label for="nightlyRate">Nightly rate (KZT)</label>
          <input type="number" id="nightlyRate" name="nightlyRate" min="1" max="10000000" step="0.01"
            value="${escapeHtml(raw.nightlyRate)}" required>
          ${errMsg('nightlyRate')}
        </div>

        <div class="field-row">
          <div class="field">
            <label for="checkIn">Check-in date</label>
            <input type="date" id="checkIn" name="checkIn" value="${escapeHtml(raw.checkIn)}" required>
            ${errMsg('checkIn')}
          </div>

          <div class="field">
            <label for="checkOut">Check-out date</label>
            <input type="date" id="checkOut" name="checkOut" value="${escapeHtml(raw.checkOut)}" required>
            ${errMsg('checkOut')}
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <label for="guests">Guests (1–12)</label>
            <input type="number" id="guests" name="guests" min="1" max="12" step="1"
              value="${escapeHtml(raw.guests)}" required>
            ${errMsg('guests')}
          </div>

          <div class="field">
            <label for="extraBed">Extra bed (+5 000 KZT/night)</label>
            <select id="extraBed" name="extraBed" required>
              <option value="no" ${selected('extraBed', 'no', 'no')}>No</option>
              <option value="yes" ${selected('extraBed', 'yes', 'no')}>Yes</option>
            </select>
            ${errMsg('extraBed')}
          </div>
        </div>

        <div class="field">
          <label for="season">Season</label>
          <select id="season" name="season" required>
            <option value="low" ${selected('season', 'low', 'mid')}>Low season (×0.8)</option>
            <option value="mid" ${selected('season', 'mid', 'mid')}>Mid season (×1.0)</option>
            <option value="high" ${selected('season', 'high', 'mid')}>High season (×1.3)</option>
          </select>
          ${errMsg('season')}
        </div>

        <button type="submit" class="btn">Calculate Stay Price</button>
      </form>
    </section>`;

  return renderLayout('Validation Error — Stay Price Calculator', content);
}

function renderResultPage(input, result, recentHistory) {
  const categoryLabel = CATEGORY_LABELS[result.category] || result.category;

  const historyRows = recentHistory
    .map((item) => {
      const cat = item.result?.category || 'standard';
      const label = CATEGORY_LABELS[cat] || cat;
      return `<tr>
        <td>${escapeHtml(item.input.checkIn)} → ${escapeHtml(item.input.checkOut)} (${item.result.nights}n)</td>
        <td>${escapeHtml(item.input.season)}</td>
        <td>${escapeHtml(item.input.extraBed)}</td>
        <td><span class="badge badge-${escapeHtml(cat)}">${escapeHtml(label)}</span></td>
        <td><strong>${formatMoney(item.result.total)}</strong></td>
      </tr>`;
    })
    .join('');

  const content = `
    <section class="card">
      <h2>Calculation Result</h2>
      <p>
        Category:
        <span class="badge badge-${escapeHtml(result.category)}">${escapeHtml(categoryLabel)}</span>
      </p>

      <div class="summary-grid">
        <div class="summary-item">Nightly rate<strong>${formatMoney(input.nightlyRate)}</strong></div>
        <div class="summary-item">Dates<strong>${escapeHtml(input.checkIn)} → ${escapeHtml(input.checkOut)} (${result.nights} nights)</strong></div>
        <div class="summary-item">Guests<strong>${input.guests}</strong></div>
        <div class="summary-item">Season / Extra bed<strong>${escapeHtml(input.season)} / ${escapeHtml(input.extraBed)}</strong></div>
        <div class="summary-item">Subtotal<strong>${formatMoney(result.subtotal)}</strong></div>
        <div class="summary-item">Long-stay discount<strong>−${formatMoney(result.discounts)}</strong></div>
        <div class="summary-item">Tourist fee (2%)<strong>+${formatMoney(result.fees)}</strong></div>
      </div>

      <div class="total-box">
        <span>Total stay price</span>
        <span>${formatMoney(result.total)}</span>
      </div>

      <div class="actions">
        <a href="/" class="btn">Calculate again</a>
        <a href="#recent-history" class="btn btn-secondary">Last 10 calculations</a>
      </div>
    </section>

    <section class="card" id="recent-history">
      <h3>Last 10 Calculations</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Stay</th>
              <th>Season</th>
              <th>Extra bed</th>
              <th>Category</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${historyRows || '<tr><td colspan="5">No calculations yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>`;

  return renderLayout('Result — Stay Price Calculator', content);
}

function renderAboutPage() {
  const content = `
    <section class="card">
      <h2>About This Service</h2>
      <p><strong>Student:</strong> ${STUDENT_NAME}</p>
      <p><strong>Student ID:</strong> ${STUDENT_ID}</p>
      <p><strong>Variant:</strong> #${VARIANT_NUMBER} — ${DOMAIN_NAME}</p>
      <p><strong>Course:</strong> Web Technologies 2 (Back End) — Assignment 1 (Plain Node.js)</p>
      <p>Calculates accommodation stay price with seasonal multipliers (low ×0.8, mid ×1.0, high ×1.3), optional extra bed (+5 000 KZT/night), long-stay discount (−10% for 7+ nights), and 2% tourist fee.</p>
      <div class="actions">
        <a href="/" class="btn">Back to Calculator</a>
      </div>
    </section>`;

  return renderLayout('About — Hotel & Hostel Booking', content);
}

function renderErrorPage(statusCode, title, message) {
  const content = `
    <section class="card">
      <h2>${statusCode} — ${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      <div class="actions">
        <a href="/" class="btn">Back to Calculator</a>
      </div>
    </section>`;

  return renderLayout(`${statusCode} ${title}`, content);
}

function toCsv(records) {
  const headers = [
    'id',
    'createdAt',
    'nightlyRate',
    'checkIn',
    'checkOut',
    'guests',
    'extraBed',
    'season',
    'nights',
    'subtotal',
    'discounts',
    'fees',
    'total',
    'category',
  ];

  const rows = records.map((r) => [
    r.id,
    r.createdAt,
    r.input.nightlyRate,
    r.input.checkIn,
    r.input.checkOut,
    r.input.guests,
    r.input.extraBed,
    r.input.season,
    r.result.nights,
    r.result.subtotal,
    r.result.discounts,
    r.result.fees,
    r.result.total,
    r.result.category,
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
    .join('\n');
}

const routes = new Map([
  [
    'GET /',
    async (_req, res) => {
      const html = await fs.readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
      sendHtml(res, 200, html);
    },
  ],
  [
    'GET /style.css',
    async (_req, res) => {
      const css = await fs.readFile(path.join(PUBLIC_DIR, 'style.css'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(css);
    },
  ],
  [
    'GET /about',
    async (_req, res) => {
      sendHtml(res, 200, renderAboutPage());
    },
  ],
  [
    'POST /calculate',
    async (req, res) => {
      const raw = await readBody(req);
      const validation = validateStayInput(raw);

      if (!validation.ok) {
        sendHtml(res, 400, renderFormWithErrors(raw, validation.errors));
        return;
      }

      const result = calculateStayPrice(validation.values);
      await appendHistory(validation.values, result);
      const recent = await getHistory(10);

      sendHtml(res, 200, renderResultPage(validation.values, result, recent));
    },
  ],
  [
    'GET /api/calculate',
    async (_req, res, url) => {
      const raw = parseQuery(url);
      const validation = validateStayInput(raw);

      if (!validation.ok) {
        sendJson(res, 400, {
          error: 'ValidationError',
          details: validation.errors,
        });
        return;
      }

      const result = calculateStayPrice(validation.values);
      const record = await appendHistory(validation.values, result);

      sendJson(res, 200, {
        input: validation.values,
        result,
        calculatedAt: record.createdAt,
      });
    },
  ],
  [
    'GET /api/history',
    async (_req, res, url) => {
      const rawLimit = url.searchParams.has('limit')
        ? url.searchParams.get('limit')
        : undefined;
      const limitCheck = validateHistoryLimit(rawLimit);

      if (!limitCheck.ok) {
        sendJson(res, 400, {
          error: 'ValidationError',
          details: { limit: limitCheck.error },
        });
        return;
      }

      const items = await getHistory(limitCheck.value);
      sendJson(res, 200, items);
    },
  ],
  [
    'DELETE /api/history',
    async (_req, res) => {
      await clearHistory();
      res.writeHead(204);
      res.end();
    },
  ],
  [
    'GET /api/history.csv',
    async (_req, res) => {
      const items = await getHistory();
      const csv = toCsv(items);
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="history.csv"',
      });
      res.end(csv);
    },
  ],
]);

function getAllowedMethods(pathname) {
  const allowed = [];
  for (const key of routes.keys()) {
    const [method, routePath] = key.split(' ');
    if (routePath === pathname) {
      allowed.push(method);
    }
  }
  return allowed;
}

const server = http.createServer(async (req, res) => {
  const start = performance.now();
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const isApi = pathname.startsWith('/api/');

  res.on('finish', () => {
    const durationMs = (performance.now() - start).toFixed(1);
    console.log(
      `${new Date().toISOString()} ${req.method} ${pathname} ${res.statusCode} ${durationMs}ms`
    );
  });

  try {
    const handler = routes.get(`${req.method} ${pathname}`);

    if (handler) {
      await handler(req, res, url);
      return;
    }

    const allowedMethods = getAllowedMethods(pathname);
    if (allowedMethods.length > 0) {
      const allowHeader = allowedMethods.join(', ');
      if (isApi) {
        sendJson(
          res,
          405,
          { error: 'MethodNotAllowed', message: `Allowed methods: ${allowHeader}` },
          { Allow: allowHeader }
        );
      } else {
        sendHtml(
          res,
          405,
          renderErrorPage(405, 'Method Not Allowed', `Use one of: ${allowHeader}`),
          { Allow: allowHeader }
        );
      }
      return;
    }

    if (isApi) {
      sendJson(res, 404, { error: 'NotFound', message: 'Endpoint not found' });
    } else {
      sendHtml(
        res,
        404,
        renderErrorPage(404, 'Not Found', 'The requested page does not exist.')
      );
    }
  } catch (err) {
    if (res.headersSent) {
      res.end();
      return;
    }

    if (err instanceof PayloadTooLargeError) {
      if (isApi) {
        sendJson(res, 413, { error: 'PayloadTooLarge', message: err.message });
      } else {
        sendHtml(
          res,
          413,
          renderErrorPage(413, 'Payload Too Large', 'Request body exceeds the 10 KB limit.')
        );
      }
      return;
    }

    console.error('Internal server error:', err);
    if (isApi) {
      sendJson(res, 500, { error: 'InternalServerError', message: 'Something went wrong' });
    } else {
      sendHtml(
        res,
        500,
        renderErrorPage(500, 'Internal Server Error', 'An unexpected error occurred.')
      );
    }
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
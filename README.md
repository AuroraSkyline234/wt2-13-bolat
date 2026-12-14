# Hotel and Hostel Stay Price Calculator

Assignment 1 for Web Technologies 2 (Back End).

- Name: Bolat Islam
- Student ID: 254118
- Variant: 13 (Hotel and Hostel Booking)

## Description

Simple web application built with plain Node.js without external libraries. It calculates total hotel or hostel stay cost, supports both an HTML form and a JSON API, validates input on the server, and saves history to `data/history.json`.

## Calculation Rules

- Nightly rate: 1 to 10,000,000 KZT
- Dates: check-out must be after check-in (1 to 365 nights)
- Guests: 1 to 12
- Extra bed: `yes` (+5000 KZT per night) or `no`
- Season multiplier: `low` (0.8), `mid` (1.0), `high` (1.3)
- Long-stay discount: 10% off subtotal for 7+ nights
- Tourist fee: 2% of subtotal
- Categories: `short` (1-2 nights), `standard` (3-6 nights), `long_stay` (7+ nights)

## How to Run

Requires Node.js 20+.

```bash
git clone [https://github.com/AuroraSkyline234/wt2-13-bolat.git](https://github.com/AuroraSkyline234/wt2-13-bolat.git)
cd wt2-13-bolat
npm start
```

Open `http://localhost:3000` in a browser.

Other commands:
- `npm run dev` - run server with auto-reload
- `npm test` - run unit tests

Default port is `3000` (can be changed with `PORT`, see `.env.example`).

## Routes

- `GET /` - calculator form
- `GET /style.css` - styles
- `GET /about` - student and variant info
- `POST /calculate` - processes form and shows result with last 10 calculations
- `GET /api/calculate` - calculates price from query string and returns JSON
- `GET /api/history` - returns calculation history as JSON (`?limit=1..100`, default 20)
- `DELETE /api/history` - clears history
- `GET /api/history.csv` - downloads history as CSV

Example API request:

```bash
curl "http://localhost:3000/api/calculate?nightlyRate=20000&checkIn=2026-07-10&checkOut=2026-07-17&guests=2&extraBed=yes&season=high"
```

## Screenshots

Form page:
![Form](./screenshots/form.png)

Result page:
![Result](./screenshots/result.png)

Validation error (400):
![Error 400](./screenshots/error-400.png)

API response in Postman:
![Postman API](./screenshots/postman-api.png)
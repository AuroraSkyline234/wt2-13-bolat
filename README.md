# Altau Lodge · Hotel and Hostel Booking

Web Technologies 2 / Assignment 2 / Variant 13
Bolat Islam · Student ID 254118

The room directory uses Express 5 and EJS. It stores rooms in `data/rooms.json`. The A1 calculator still uses the original `lib/calculator.js`.

## Run locally

Use Node.js 22 or newer and npm. From the project directory run

```sh
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). Set the PORT environment variable to change the port. Use `npm run dev` for watch mode or `npm test` for the A1 and A2 tests. Supertest is a development dependency. The room tests use a temporary JSON file.

## Pages and actions

| Method | Path | Result |
| --- | --- | --- |
| GET | / | 200, home and navigation |
| GET | /rooms | 200, filtered room directory or 400 for invalid queries |
| GET | /rooms/new | 200, empty form |
| POST | /rooms | 303 to details, 400 for invalid fields or 409 for duplicate number |
| GET | /rooms/:id | 200, room details or 404 |
| GET | /rooms/:id/edit | 200, populated form or 404 |
| POST | /rooms/:id | 303 to details, 400, 404 or 409 |
| POST | /rooms/:id/delete | Browser confirmation, then 303 to the list or 404 |
| GET | /calculator | 200, form and recent calculations, or 400 for invalid input |
| POST | /calculator | Save a valid calculation and redirect with 303, or 400 |
| GET | /about | 200, author and variant |

Successful POST requests redirect to a GET with a short confirmation. Refreshing the result page does not repeat the write. A failed submission renders the submitted values and field errors directly.

## Read-only API

| GET path | Response |
| --- | --- |
| /api/rooms | 200, room array or 400 for invalid queries |
| /api/rooms/:id | 200, room object or 404 with error and message |
| /api/calculate | 200, A1 result or 400 with field errors |

[Example filtered rooms](http://localhost:3000/api/rooms?q=wi-fi&type=double&sort=pricePerNight&order=desc&page=1&limit=2)

- `q` matches room number, type, amenities and description without regard to case.
- `type` accepts single, double, suite or dorm. Leave it empty for all types.
- `sort` accepts number, capacity, floor or pricePerNight. Order is asc or desc.
- The HTML list shows six rooms per page by default. Previous and Next preserve filters. The API returns all matches unless page or limit is set. Page starts at 1 and limit ranges from 1 to 100.

[Example stay calculation](http://localhost:3000/api/calculate?nightlyRate=20000&checkIn=2026-07-01&checkOut=2026-07-05&guests=2&extraBed=no&season=mid)

A stay lasts 1–365 nights for 1–12 guests. Seasonal factors are low ×0.8, mid ×1 and high ×1.3. An extra bed adds 5,000 KZT per night. Stays of at least seven nights receive a 10% discount. The tourist fee is 2% of the subtotal. Only the HTML form saves calculations to local history.

## Rooms and business rule

The starter file has nine rooms. Each has a UUID, room number, type, capacity (1–12), nightly price in KZT, floor, amenities array, description and creation and update timestamps. The form accepts comma-separated amenities. Description is an optional text field for notes and the escaping demonstration.

Room numbers must be unique after trimming and ignoring case. The service excludes the current room when editing and raises DuplicateRoom for a conflict. The error handler responds with 409 and displays the error beside the room number. The repository queues writes in one Node process so concurrent creates cannot claim the same number.

## Request flow

`app.js` exports the configured application for Supertest. Only `server.js` starts a listener.

1. Body parsers populate req.body. Static files are served before the request logger.
2. The logger subscribes to finish so it can record the final status and elapsed time.
3. Routers select controllers. loadItem resolves IDs once. The same schema validates create and update.
4. Controllers choose HTML or JSON. Services handle domain rules. The repository reads and replaces the JSON file.
5. Unmatched requests reach the 404 middleware. The four-argument error handler runs last and handles validation errors and rejected promises. Unexpected failures are logged on the server and return a generic message.

## Browser checks

### Filtered directory
![Double rooms ordered by price](screenshots/rooms.png)

### Form validation
Submit capacity 14 with browser checks disabled to see the server return 400 and keep the submitted values.
![Invalid capacity](screenshots/validation.png)

### Room details
![Room details](screenshots/details.png)

### Missing page
![404 page](screenshots/404.png)

### Escaped input
Save `<script>alert(1)</script>` in Description. EJS escapes the text with `<%= %>`. The details page displays it literally and no dialog opens. Raw EJS output is reserved for partial includes.
![Script displayed as text](screenshots/xss.png)

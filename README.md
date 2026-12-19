# Jenny Nail Salon · Edison Park

Simple, fast website with online booking. Plain HTML/CSS/JS, no build step.

## Run locally
Open `index.html`, or run `python3 -m http.server` and visit http://localhost:8000.

## Edit content
Everything lives at the top of `app.js`:
- `SALON`: address, phone, email, opening hours, booking endpoint
- `SERVICES`: names, prices, and how long each one takes
- `GALLERY`: photo file names

## Photos
Put photos in `images/`:
- `images/hero.jpg` for the big photo at the top
- `images/work-1.jpg` … `images/work-8.jpg` for the gallery

Missing photos show a soft pink placeholder.

## Bookings
- If `SALON.bookingEndpoint` is set (e.g. a Formspree form URL), bookings are POSTed there as JSON.
- Otherwise the client is offered a pre-filled text/email to the salon's phone/email.

# ParkFix Frontend

Responsive HTML/CSS/JavaScript + Bootstrap 5 frontend for the ParkFix Flask application.

## Run
1. Keep this `frontend` folder beside your Flask backend project.
2. Update `js/config.js` and set `API_BASE_URL` if Flask is not served from the same origin.
3. Start the Flask backend.
4. Serve the frontend over HTTP (for example, VS Code Live Server). Open `html/index.html`.

> Do not open pages using `file://`; browser fetch requests and local storage work best over HTTP.

## API integration
The frontend calls these endpoints using `fetch`:
- `POST /register`
- `POST /login`
- `GET /parks`
- `POST /report-complaint`
- `GET /complaints`
- `GET /complaints/<complaint_id>`

The expected request/response fields are documented in `js/api.js` and can be adjusted there to match your Flask implementation. The default requests use JSON. If your backend uses different field names or response wrappers, update the small mapping functions in `api.js`.

Authentication token is stored in `localStorage` when the login response contains `token` or `access_token`. If your backend uses session cookies, set `credentials: "include"` in `api.js` and configure Flask CORS accordingly.

## Structure
- `html/` — all pages
- `css/` — shared responsive styles
- `js/` — API client and page logic
- `images/` — image assets (replace `park-placeholder.svg` with your own photos if desired)

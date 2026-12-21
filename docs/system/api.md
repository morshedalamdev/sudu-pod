# Production orders API

[Setup](setup.md) · [Architecture](architecture.md) · [SQLite](database.md) · [Tests](testing.md)

All routes use the `/api` prefix. The [local setup](setup.md#first-start) uses `http://127.0.0.1:3000`. Send JSON objects for login, order creation and status changes. The JSON parser accepts up to 16 KiB. Unknown form fields and unknown list parameters are rejected.

| Method and path | Credential | Success |
| --- | --- | --- |
| [POST /api/auth/login](#1-sign-in) | Username and password | 200 with user, access JWT and refresh cookie |
| [POST /api/orders](#2-create-an-order) | Bearer access JWT | 201 with the creation receipt |
| [GET /api/orders](#3-list-orders) | Bearer access JWT | 200 with a page and matching total |
| [PATCH /api/orders/:id](#4-advance-production) | Bearer access JWT | 200 with the updated order |
| [POST /api/auth/refresh](#5-renew-the-session) | Current `sudu_refresh` cookie | 200 with replacement credentials |
| [POST /api/auth/logout](#6-sign-out) | Bearer access JWT | 204 with no body |

## Run the examples

Start the [dashboard and API](../../README.md#run-locally) or [just the API](setup.md#first-start). Run the shell blocks in order in a second Bash or Zsh terminal at the repository root. They use Node 24, curl and jq. The examples assume the default local seed and matching client and server calendars.

**Use a development database.** This walkthrough replaces the manager’s previous session, creates one order and advances it to In Progress. To inspect orders without changing them, skip steps 2 and 4. In step 3 remove the line containing both `status=Pending` and `dueDate=$DUE` to include all statuses and dates. Signing in, renewing and signing out still change session records.

The sample responses show a fresh database, a plant date of 2026-12-21 and the Asia/Shanghai time zone. Dates, IDs, totals and credentials will vary. The shell computes tomorrow’s date and captures the actual order ID. Token placeholders in the responses are illustrative.

```sh
API=http://127.0.0.1:3000/api
JAR=$(mktemp)
DUE=$(node -p 'const d = new Date(); new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + 1)).toISOString().slice(0, 10)')
```

## 1. Sign in

`POST /api/auth/login` accepts a nonblank `username` and `password`. The username is trimmed. The password is checked as entered. The following sample shows the body shape.

```json
{
  "username": "manager",
  "password": "<local seed password>"
}
```

Read only the seed fields into the request. Store the cookie in the private temporary file and the access token in a shell variable.

```sh
ACCESS=$(
  node --env-file=server/.env -p 'JSON.stringify({username: process.env.SEED_USERNAME, password: process.env.SEED_PASSWORD})' |
    curl -fsS -c "$JAR" -H 'Content-Type: application/json' --data-binary @- "$API/auth/login" |
    jq -er '.accessToken'
)
```

**200 OK** returns the manager profile and an access JWT. The refresh JWT arrives separately in `Set-Cookie`.

```json
{
  "user": { "id": 1, "username": "manager" },
  "accessToken": "<access JWT>"
}
```

```http
Cache-Control: no-store
Set-Cookie: sudu_refresh=<refresh JWT>; Path=/api/auth; Expires=<session deadline>; HttpOnly; SameSite=Strict
```

HTTPS origin configuration adds `Secure`. A successful login revokes prior sessions for this user. A supplied `Origin` on any auth request must match the [configured list](setup.md#configuration).

The login limiter counts failed attempts reaching the route by the IP Express sees. Clients behind the same reverse proxy can share a quota. After ten failures in a 15-minute window, further attempts receive 429 and `Retry-After` in seconds. Successful sign-ins do not count.

## 2. Create an order

`POST /api/orders` accepts exactly three body fields. The server assigns the ID, status and priority.

| Field | Accepted value |
| --- | --- |
| `productName` | String with at least two Unicode code points after trimming. Unpaired surrogates are rejected. |
| `quantity` | Positive JSON number. Fractions are allowed. Quoted numbers are invalid. |
| `dueDate` | Valid `YYYY-MM-DD` calendar date after today in the plant time zone. |

For a plant date of 2026-12-21, the command below sends this JSON object.

```json
{ "productName": "Valve", "quantity": 100, "dueDate": "2026-12-22" }
```

```sh
KEY=$(node -p 'crypto.randomUUID()')
PAYLOAD=$(jq -nc --arg due "$DUE" '{productName:"Valve", quantity:100, dueDate:$due}')
ORDER=$(curl -fsS "$API/orders" \
  -H "Authorization: Bearer $ACCESS" \
  -H "Idempotency-Key: $KEY" \
  -H 'Content-Type: application/json' \
  --data "$PAYLOAD")
ID=$(printf '%s' "$ORDER" | jq -er '.id')
printf '%s\n' "$ORDER" | jq
```

**201 Created** returns the order. The [priority calculation](architecture.md#priority-score) gives 80 for 100 units due tomorrow.

```json
{
  "id": 1,
  "productName": "Valve",
  "quantity": 100,
  "status": "Pending",
  "dueDate": "2026-12-22",
  "priorityScore": 80
}
```

**Retry behavior.** The `Idempotency-Key` header is optional and must be a UUID when supplied. Generate it once per intended creation. To retry, reuse the exact key and original payload without rerunning the key generator. A new key or an omitted key can create another order.

The API validates the body shape first. For an existing key and actor, it compares the trimmed product name, quantity and due date. A difference returns 409. A match returns the original 201 receipt with `Pending`, even if the order has advanced or the due date has arrived. The stored status stays unchanged.

## 3. List orders

`GET /api/orders` accepts query parameters. This request finds pending work due tomorrow and sorts by highest priority first.

```sh
curl -fsS -G "$API/orders" -H "Authorization: Bearer $ACCESS" \
  --data-urlencode 'status=Pending' --data-urlencode "dueDate=$DUE" \
  --data-urlencode 'page=1' --data-urlencode 'pageSize=10' \
  --data-urlencode 'sortBy=priorityScore' --data-urlencode 'direction=desc' | jq
```

**200 OK** returns the matching page.

```json
{
  "items": [
    {
      "id": 1,
      "productName": "Valve",
      "quantity": 100,
      "status": "Pending",
      "dueDate": "2026-12-22",
      "priorityScore": 80
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 10,
  "plantTimeZone": "Asia/Shanghai"
}
```

| Parameter | Allowed values | Default |
| --- | --- | --- |
| `page` | Decimal digits, 1–2,147,483,647 | `1` |
| `pageSize` | Decimal digits, 1–100 | `10` |
| `status` | `Pending`, `In Progress` or `Completed` | All statuses |
| `dueDate` | Exact `YYYY-MM-DD`, including past dates | All dates |
| `priorityScore` | Decimal digits, 0–100 inclusive | All scores |
| `sortBy` | `dueDate`, `priorityScore` or `status` | `dueDate` |
| `direction` | `asc` or `desc` | `asc` |

Filters combine with AND. Send each parameter once. Encode the space in `In Progress` as `%20` or `+`. Use `direction` for sort order. The API rejects `sortDirection` and `search`.

`total` counts all matches before pagination. An out-of-range page returns 200 with `items: []` and preserves the matching total. Status sorting follows the production sequence. ID breaks ties in the same direction as the primary sort. `plantTimeZone` is the server’s resolved time zone.

## 4. Advance production

`PATCH /api/orders/:id` requires a positive, safe integer ID in decimal digits. The body contains only the target `status`. The two allowed steps are **Pending → In Progress → Completed**.

```sh
curl -fsS -X PATCH "$API/orders/$ID" \
  -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' \
  --data '{"status":"In Progress"}' | jq
```

**200 OK** returns the updated order.

```json
{
  "id": 1,
  "productName": "Valve",
  "quantity": 100,
  "status": "In Progress",
  "dueDate": "2026-12-22",
  "priorityScore": 80
}
```

To finish production, change the body to `{"status":"Completed"}`. An unknown status fails validation with 400. A missing order returns 404. Repeating, skipping or reversing a step returns 409, as does a stale write. Reload the list before deciding whether to submit another action.

## 5. Renew the session

`POST /api/auth/refresh` requires the current refresh cookie. Send no body. An expired access token does not prevent refresh. Read and update the same cookie jar.

```sh
ACCESS=$(
  curl -fsS -X POST -b "$JAR" -c "$JAR" "$API/auth/refresh" |
    jq -er '.accessToken'
)
```

**200 OK** returns a fresh access token and rotates the cookie with another `Set-Cookie` header.

```json
{
  "user": { "id": 1, "username": "manager" },
  "accessToken": "<replacement access JWT>"
}
```

Access lasts up to 15 minutes. Both credentials expire by the original seven-day session deadline. A consumed refresh token returns 401. The Vue client shares a pending refresh across order calls and retries each operation at most once with the replacement access token. See [session renewal](architecture.md#session-renewal).

## 6. Sign out

`POST /api/auth/logout` requires a valid access JWT. No body is needed. Passing the cookie jar lets curl process the cookie removal.

```sh
curl -fsS -i -X POST "$API/auth/logout" \
  -H "Authorization: Bearer $ACCESS" -b "$JAR" -c "$JAR"
```

**204 No Content** revokes the session and expires the cookie. There is no JSON body. Selected response headers are shown below.

```http
HTTP/1.1 204 No Content
Cache-Control: no-store
Set-Cookie: sudu_refresh=; Path=/api/auth; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Strict
```

Verify that the same access token now returns 401, then remove the walkthrough's temporary cookie file and shell variables.

```sh
curl -isS "$API/orders" -H "Authorization: Bearer $ACCESS"
rm -f -- "$JAR"
unset ACCESS API DUE ID JAR KEY ORDER PAYLOAD
```

## Error responses

Failures use a JSON `message` and may include `fields` with arrays of messages. Use the HTTP status for handling. For example, a create request with `quantity: 0` and otherwise valid fields returns **400 Bad Request**.

```json
{
  "message": "Validation failed.",
  "fields": { "quantity": ["Enter a quantity greater than zero."] }
}
```

A direct jump from Pending to Completed returns **409 Conflict**.

```json
{ "message": "Cannot change order status from Pending to Completed." }
```

| Status | Meaning and next step |
| --- | --- |
| 400 | Correct malformed JSON, invalid fields, query values, path parameters or the request key. Login also returns 400 for a non-JSON form. |
| 401 | Login returns `Invalid username or password.` Invalid access or refresh returns `Sign in again.` Only access failures carry `WWW-Authenticate: Bearer`. A rejected refresh requires a new login. |
| 403 | The supplied auth origin is outside the configured list. Check scheme, host and port. |
| 404 | `Order not found.` for an absent ID, or `Route not found.` for an unknown path or unsupported method. |
| 409 | Resolve a status conflict by rereading the order. For a reused creation key, check whether the request is a retry or a new order. |
| 413 | Reduce the JSON body to 16 KiB or less. |
| 415 | Use `application/json` on order writes and a supported encoding. |
| 429 | Wait for the login limiter's `Retry-After` interval. |
| 500 | `Unexpected server error.` Check server-side state before retrying a write. Preserve the key for a retried creation. |

[Auth routes](../../server/src/routes/auth.routes.ts) · [Order routes](../../server/src/routes/orders.routes.ts) · [Validation schemas](../../server/src/schemas/orders.schema.ts) · [Error mapping](../../server/src/middlewares/error.middleware.ts)

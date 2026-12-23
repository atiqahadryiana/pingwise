# Pingwise

Pingwise is a self-hosted API testing tool for creating endpoints, running HTTP requests, configuring assertions, and reviewing run history. It has no login and is intended for local use or a private network.

## Features

- Endpoint CRUD for `GET`, `POST`, `PUT`, and `DELETE`
- JSON headers and optional JSON request bodies
- Timeout and response-size limits
- Shared test runner with safe redirect handling
- Status, response-time, JSON field, and JSON Schema assertions
- Manual run history with date and status filters
- Bulk runs with a maximum of three concurrent requests
- Light and dark themes
- Local mock server for testing

## Stack

- Frontend: Next.js, React, Tailwind CSS
- API: NestJS
- Database: Supabase PostgreSQL
- Tests: Jest, Supertest, and Vitest

## Requirements

- Node.js 24
- npm 11
- A Supabase project or local Supabase instance

## Setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create a local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Configure `.env`:

   ```env
   PINGWISE_ENV=development
   PINGWISE_FRONTEND_ORIGIN=http://127.0.0.1:3000
   PINGWISE_ENCRYPTION_KEY=
   PINGWISE_ALLOW_PRIVATE_TARGETS=false

   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

   PORT=3001
   ```

4. Apply the SQL migrations from `supabase/migrations/` to the same Supabase database configured in `.env`, in filename order.

5. Start the web app and API:

   ```powershell
   npm run dev
   ```

6. Open:

   - Web app: `http://127.0.0.1:3000`
   - API: `http://127.0.0.1:3001/api`

For local Supabase, start it with `supabase start`, then use the API URL and keys printed by `supabase status`.

## Environment variables

| Variable | Purpose |
|---|---|
| `PINGWISE_ENV` | Use `development` or `test` |
| `PINGWISE_FRONTEND_ORIGIN` | The only browser origin allowed by API CORS |
| `PINGWISE_ENCRYPTION_KEY` | Key used for future encrypted secret storage |
| `PINGWISE_ALLOW_PRIVATE_TARGETS` | Set to `true` only for local/private-network testing |
| `SUPABASE_URL` | Development Supabase URL |
| `SUPABASE_ANON_KEY` | Development Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Development Supabase service-role/secret key |
| `SUPABASE_TEST_URL` | Optional separate test database URL |
| `SUPABASE_TEST_ANON_KEY` | Optional test database anon/publishable key |
| `SUPABASE_TEST_SERVICE_ROLE_KEY` | Optional test database service-role/secret key |
| `PORT` | NestJS API port |

Keep service-role and encryption keys private. Do not commit `.env` or expose server secrets in the frontend.

## Create and run an endpoint

1. Click **New endpoint**.
2. Enter a name.
3. Choose `GET`, `POST`, `PUT`, or `DELETE`.
4. Enter the complete URL.
5. Add a JSON headers object, for example:

   ```json
   {
     "Accept": "application/json",
     "Authorization": "Bearer your-token"
   }
   ```

6. Add a JSON body only when required by the endpoint.
7. Set the timeout and response-size limit.
8. Click **Create endpoint**.
9. Click **Run** to execute one endpoint or **Run all** to run every endpoint with up to three concurrent requests.

Public HTTPS and HTTP URLs require no private-target setting. For local or private-network targets, set:

```env
PINGWISE_ALLOW_PRIVATE_TARGETS=true
```

Cloud metadata and link-local targets are always blocked.

### HTTP methods

| Method | Typical purpose |
|---|---|
| `GET` | Read data |
| `POST` | Create or submit data |
| `PUT` | Replace or update an existing resource |
| `DELETE` | Remove a resource |

## Assertions

Open an endpoint and select **Assertions** to configure:

- Expected status code
- JSON field value using a JSONPath such as `$.token`
- Maximum response time
- JSON Schema

With no assertions configured, a response in the `2xx` range passes. When assertions are configured, every configured check must pass.

Example:

```json
{
  "expected_status": 200,
  "response_field_jsonpath": "$.ok",
  "response_field_expected": true,
  "response_time_budget_ms": 500,
  "json_schema": {
    "type": "object",
    "required": ["ok"],
    "properties": {
      "ok": {
        "type": "boolean"
      }
    }
  }
}
```

## History

Open an endpoint and select **History** to:

- Review timestamps, status codes, latency, pass/fail results, trigger type, and response bodies
- Filter by pass/fail or HTTP status range
- Filter by date range
- Navigate between result pages

## Local mock server

Start the included mock server:

```powershell
npm run mock -w @pingwise/api
```

It listens at `http://127.0.0.1:4010`.

| Route | Result |
|---|---|
| `/ok` | HTTP 200 JSON |
| `/redirect` | HTTP 302 redirect |
| `/not-found` | HTTP 404 JSON |
| `/error` | HTTP 500 JSON |
| `/text` | HTTP 200 plain text |
| `/slow` | Delayed HTTP 200 JSON |
| `/oversized` | Large HTTP 200 JSON response |

## Commands

| Command | Description |
|---|---|
| `npm run dev` | Start API and web app |
| `npm run build` | Build API and web app |
| `npm run lint` | Lint both apps |
| `npm run typecheck` | Strictly type-check both apps |
| `npm run test` | Run API and frontend tests |
| `npm run test:api` | Run API tests |
| `npm run test:web` | Run frontend tests |

## Security and limitations

> [!WARNING]
> Pingwise has no login or multi-user authorization. Run it only on localhost or a trusted private network.

- CORS allows only `PINGWISE_FRONTEND_ORIGIN`.
- Private targets are blocked by default.
- Cloud metadata and link-local addresses are always blocked.
- Secrets and webhook URLs must be encrypted before persistent storage in later secret-handling work.
- The frontend uses the NestJS API only; it does not query Supabase or execute requests directly.
- History, assertions, bulk runs, and environments are under active phased development.

## Troubleshooting

### CORS errors

Set `PINGWISE_FRONTEND_ORIGIN` exactly to the browser URL:

```env
PINGWISE_FRONTEND_ORIGIN=http://127.0.0.1:3000
```

Restart the API after changing `.env`.

### Port already in use

Find and stop the specific process only if it is an old Pingwise server:

```powershell
Get-NetTCPConnection -LocalPort 3000,3001 -State Listen |
  Select-Object OwningProcess,LocalAddress,LocalPort
```

Stop a stale process by PID:

```powershell
Stop-Process -Id <PID> -Force
```

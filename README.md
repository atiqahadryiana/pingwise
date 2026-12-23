<div align="center">

# 📡 Pingwise

### A self-hosted API testing tool

Create endpoints, run HTTP requests, configure assertions and review run history

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)

<img src="https://open-sdg.org/sdg-translations/assets/img/goals/en/9.png" width="60" alt="SDG 9: Industry, Innovation and Infrastructure">

<br>

[Features](#-features) · [Setup](#-setup) · [Usage](#-create-and-run-an-endpoint) · [Commands](#-commands) · [Security](#-security-and-limitations) · [Help](#-troubleshooting)

</div>

> [!WARNING]
> Pingwise has **no login or multi-user authorization**. Run it only on localhost or a trusted private network.

---

## ✨ Features

| | Feature |
|:-:|---|
| 🔗 | Endpoint CRUD for `GET`, `POST`, `PUT` and `DELETE` |
| 🧾 | JSON headers and optional JSON request bodies |
| ⏱️ | Timeout and response-size limits |
| 🛡️ | Shared test runner with safe redirect handling |
| ✅ | Status, response-time, JSON field and JSON Schema assertions |
| 📜 | Manual run history with date and status filters |
| ⚡ | Bulk runs with a maximum of three concurrent requests |
| 🛡️ | Security checks for transport, private targets, metadata addresses, credentials and limits |
| 🌗 | Light and dark themes |
| 🧪 | Local mock server for testing |

## 🧰 Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, Tailwind CSS |
| API | NestJS |
| Database | Supabase PostgreSQL |
| Tests | Jest, Supertest, Vitest |

---

## 🚀 Setup

**Requirements:** Node.js 24, npm 11 and a Supabase project or local Supabase instance.

**1. Install dependencies**

```powershell
npm install
```

**2. Create a local environment file**

```powershell
Copy-Item .env.example .env
```

**3. Configure `.env`**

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

**4. Apply the migrations** from `supabase/migrations/`, in filename order, to the database configured in `.env`.

**5. Start the web app and API**

```powershell
npm run dev
```

| Service | Address |
|---|---|
| 🌐 Web app | `http://127.0.0.1:3000` |
| 🔌 API | `http://127.0.0.1:3001/api` |

> [!TIP]
> For local Supabase, run `supabase start`, then use the API URL and keys printed by `supabase status`.

<details>
<summary><b>Environment variable reference</b></summary>

| Variable | Purpose |
|---|---|
| `PINGWISE_ENV` | Use `development` or `test` |
| `PINGWISE_FRONTEND_ORIGIN` | The only browser origin allowed by API CORS |
| `PINGWISE_ENCRYPTION_KEY` | Key used for future encrypted secret storage |
| `PINGWISE_ALLOW_PRIVATE_TARGETS` | Set to `true` only for local/private-network testing |
| `SUPABASE_URL` | Development Supabase URL |
| `SUPABASE_ANON_KEY` | Development anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Development service-role/secret key |
| `SUPABASE_TEST_URL` | Optional separate test database URL |
| `SUPABASE_TEST_ANON_KEY` | Optional test anon/publishable key |
| `SUPABASE_TEST_SERVICE_ROLE_KEY` | Optional test service-role/secret key |
| `PORT` | NestJS API port |

</details>

> [!CAUTION]
> Keep service-role and encryption keys private. Don't commit `.env` or expose server secrets in the frontend.

---

## 🎯 Create and run an endpoint

1. Click **New endpoint** and enter a name.
2. Choose `GET`, `POST`, `PUT` or `DELETE`.
3. Enter the complete URL.
4. Add a JSON headers object:

   ```json
   {
     "Accept": "application/json",
     "Authorization": "Bearer your-token"
   }
   ```

5. Add a JSON body only when the endpoint requires one.
6. Set the timeout and response-size limit.
7. Click **Create endpoint**.
8. Click **Run** for one endpoint, or **Run all** for every endpoint.

| Method | Typical purpose |
|---|---|
| `GET` | Read data |
| `POST` | Create or submit data |
| `PUT` | Replace or update an existing resource |
| `DELETE` | Remove a resource |

Public HTTP and HTTPS URLs need no extra setting. For local or private-network targets, set `PINGWISE_ALLOW_PRIVATE_TARGETS=true`. Cloud metadata and link-local targets are always blocked.

---

## ✅ Assertions

Open an endpoint and select **Assertions** to configure the expected status code, a JSON field value (JSONPath such as `$.token`), maximum response time and JSON Schema.

With no assertions, any `2xx` response passes. Otherwise, every configured check must pass.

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
      "ok": { "type": "boolean" }
    }
  }
}
```

## 📜 History

Open an endpoint and select **History** to:

- Review timestamps, status codes, latency, pass/fail results, trigger type and response bodies.
- Filter by pass/fail, HTTP status range or date range.
- Navigate between result pages.

## Security checks

Open an endpoint and select **Security** to run a local preflight review.

The security check reports:

- HTTPS versus cleartext HTTP transport
- Credentials embedded in URLs
- Cloud metadata targets
- Private or link-local addresses
- Sensitive header names
- Response-size limits
- Request timeout limits
- Redirect destinations

Each finding is labeled as pass, info, warning, or blocked. The summary includes a security score from `0` to `100`. Security findings never include secret header values or credentials.

API route:

```text
POST /api/endpoints/:id/security-check
```

## 🧪 Local mock server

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

---

## 🛠 Commands

| Command | Description |
|---|---|
| `npm run dev` | Start API and web app |
| `npm run build` | Build API and web app |
| `npm run lint` | Lint both apps |
| `npm run typecheck` | Strictly type-check both apps |
| `npm run test` | Run API and frontend tests |
| `npm run test:api` | Run API tests |
| `npm run test:web` | Run frontend tests |

---

## 🔒 Security and limitations

- CORS allows only `PINGWISE_FRONTEND_ORIGIN`.
- Private targets are blocked by default.
- Cloud metadata and link-local addresses are always blocked.
- Secrets and webhook URLs must be encrypted before persistent storage in later secret-handling work.
- The frontend uses the NestJS API only. It doesn't query Supabase or execute requests directly.
- History, assertions, bulk runs and environments are under active phased development.

---

## 🩹 Troubleshooting

<details>
<summary><b>CORS errors</b></summary>

Set `PINGWISE_FRONTEND_ORIGIN` exactly to the browser URL, then restart the API:

```env
PINGWISE_FRONTEND_ORIGIN=http://127.0.0.1:3000
```

</details>

<details>
<summary><b>Port already in use</b></summary>

Find the process, and stop it only if it is an old Pingwise server:

```powershell
Get-NetTCPConnection -LocalPort 3000,3001 -State Listen |
  Select-Object OwningProcess,LocalAddress,LocalPort
```

```powershell
Stop-Process -Id <PID> -Force
```

</details>

<div align="center">

📡 **Ping. Test. Learn.** 📡

</div>

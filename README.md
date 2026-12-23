<div align="center">

# 📡 Pingwise

### A self-hosted API testing tool

![Phase](https://img.shields.io/badge/Phase-0-F59E0B?style=for-the-badge)
![Node.js](https://img.shields.io/badge/Node.js_24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)
![npm](https://img.shields.io/badge/npm_11-CB3837?style=for-the-badge&logo=npm&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)

<img src="https://open-sdg.org/sdg-translations/assets/img/goals/en/9.png" width="60" alt="SDG 9: Industry, Innovation and Infrastructure">

<br>

[Overview](#-overview) · [Setup](#-phase-0-setup) · [Commands](#-commands) · [Security](#-security-and-limitations)

</div>

---

## 🔭 Overview

Pingwise is planned in phases. **Phase 0** lays the foundation:

| | Included |
|:-:|---|
| 🧱 | Workspace |
| 🗄️ | Database schema |
| 💓 | API health checks |
| 🖥️ | Frontend shell |
| 🧪 | Test setup |

---

## 🚀 Phase 0 setup

1. Install **Node.js 24** and **npm 11**.
2. Install dependencies from the repository root:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and configure Supabase.
4. Apply `supabase/migrations/202612230001_phase0_schema.sql` to the development database.
5. Start the app:

   ```bash
   npm run dev
   ```

| Service | Address |
|---|---|
| 🔌 API | `http://127.0.0.1:3001/api` |
| 🌐 Web app | `http://127.0.0.1:3000` |

---

## 🛠 Commands

| Command | Description |
|---|---|
| `npm run dev` | Start API and web app |
| `npm run build` | Build both apps |
| `npm run lint` | Lint both apps |
| `npm run typecheck` | Type-check both apps |
| `npm run test` | Run all test suites |
| `npm run test:api` | Run API tests |
| `npm run test:web` | Run frontend tests |
| `npm run mock -w @pingwise/api` | Start the local mock server on port 4010 |

---

## 🔒 Security and limitations

> [!WARNING]
> Pingwise has **no login** and is intended only for local use or a private network. Don't expose it to the public internet.

- Set `PINGWISE_FRONTEND_ORIGIN` to allow only the frontend origin.
- Target SSRF protections and secret encryption are implemented in later phases.

<div align="center">

📡 **Ping. Test. Learn.** 📡

</div>

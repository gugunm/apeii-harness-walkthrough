# APEII HARNESS

Kinora — an open-source, self-hostable mobile app that keeps a family organized (see `docs/plan/PRD.md`).

### AGENTS.md Rule

> lebih baik menulis apa yang tidak boleh, daripada apa yang boleh

## Prerequisites

- Node 22+ and pnpm (`corepack enable` or `npm i -g pnpm`)
- Docker (Docker Desktop or OrbStack) for Postgres, Qdrant and Lens
- For Android builds only: JDK 21 and the Android SDK (see `docs/rules/mobile.md`)

## Setup

```sh
pnpm install
cp .env.example .env          # then fill in what you need (OPENAI_API_KEY, BETTER_AUTH_SECRET, ...)
```

## Database + infra

```sh
pnpm infra:up                              # Postgres + Qdrant (infra/docker-compose.yml)
pnpm --filter @apeii/db db:migrate         # apply migrations
```

Postgres listens on `localhost:54329` (database `apeii`, user/password `postgres`). Change it with `DATABASE_URL`.

## Run the apps

### API (port 3000)

```sh
pnpm --filter api dev
```

### Web app (`apps/platform`, port 5173)

```sh
pnpm --filter platform dev
```

### Mobile app in the browser (`apps/mobile`)

```sh
pnpm --filter mobile dev
```

Open the URL Vite prints: `http://localhost:5173`, or `http://localhost:5174` when the
web app already holds 5173. Both origins are allowed by the API's CORS.

### Mobile app on Android (device or BlueStacks)

The emulator reaches the host machine as `10.0.2.2`, so build with that API URL:

```sh
cd apps/mobile
VITE_API_URL=http://10.0.2.2:3000 pnpm build
npx cap sync android
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@21 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools ./gradlew assembleDebug
```

Install the APK (BlueStacks: enable ADB in its settings, then it shows up as `emulator-5554`):

```sh
adb install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.rukun.app/.MainActivity
```

`npx cap run android --target emulator-5554` does build + install + launch in one step.

### Agent CLI (`packages/agents`)

Runs the Kinora agent from the terminal, with chat memory and Lens tracing:

```sh
pnpm runner:run "hello"                            # default model, session 'cli'
pnpm runner:run "what's today?" --session mine     # history persists per session
pnpm runner:run "hi" --model zai-org/GLM-5.3-Flash         # any model from harness.config.ts
```

Without an OpenAI key, point the agent at an OpenAI-compatible gateway in `.env`
(`OPENAI_BASE_URL` + `OPENAI_DEFAULT_MODEL`, see `docs/decision/0008-local-llm-gateway.md`).
Chat memory needs `pnpm db:up`; Lens tracing needs `pnpm lens:up`.

## Tests, lint, format

```sh
pnpm --filter api test       # vitest, apps/api
pnpm lint                    # oxlint
pnpm format                  # oxfmt
```

## Docs

Rules and plans live in `docs/` — start at `docs/rules/README.md` and `docs/plan/build-plan.md`.

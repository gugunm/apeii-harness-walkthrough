# Kinora

An open-source, self-hostable mobile app that keeps a family organized: it turns chat messages and photos of school letters or bills into tasks and reminders, and answers questions from the family's own documents. See [docs/plan/PRD.md](docs/plan/PRD.md). MIT licensed, see [LICENSE](LICENSE).

## Prerequisites

- Git, Node 22+ and pnpm 12 (`npm i -g pnpm@12`)
- Docker with Compose v2 (Docker Desktop, OrbStack or Docker Engine)
- An OpenAI API key, or a key for an OpenAI-compatible gateway with a vision-capable model
- For the Android app: JDK 21 and the Android SDK. For iOS: a Mac with Xcode.

## Run the server

```sh
git clone <this repo> kinora && cd kinora
pnpm install
cp .env.example .env
```

Edit `.env`:

- `BETTER_AUTH_SECRET`: a random value, for example the output of `openssl rand -hex 32`. The API in Docker does not start without it.
- `OPENAI_API_KEY`: your key. For a gateway also set `OPENAI_BASE_URL` and `OPENAI_DEFAULT_MODEL` (see [decision 0008](docs/decision/0008-local-llm-gateway.md)).
- Everything else can stay as it is.

Start Postgres, Qdrant, the database migrations and the API:

```sh
pnpm stack:up
curl http://localhost:3000        # prints: ok
```

The first `pnpm stack:up` builds the API image (a few minutes; it downloads the embedding model into the image). Data stays in Docker volumes. `pnpm stack:down` stops everything and keeps the data.

What the stack uses and why: [decision 0020](docs/decision/0020-api-in-docker-compose.md).

### Push notifications (optional)

Set `FIREBASE_SERVICE_ACCOUNT_PATH` in `.env` to the absolute path of your Firebase service-account key (Firebase console, Project settings, Service accounts), then run `pnpm stack:up` again. Without it reminders are only logged. The Android app also needs `apps/mobile/android/app/google-services.json` from the same Firebase project ([docs/rules/mobile.md](docs/rules/mobile.md)).

### Tracing with Lens (optional)

```sh
cp infra/lens/.env.example infra/lens/.env
```

In `infra/lens/.env`, replace each `replace-with-...` value with a random one (`openssl rand -hex 32`; `LENS_ALERT_SECRET_KEY` needs the `kid:base64` form described there), and set `SYSTEM_MONITOR_DATA_PATH` to the output of `docker info --format '{{.DockerRootDir}}'`. Then:

```sh
pnpm lens:up                      # Lens at http://localhost:4100
```

Sign up in Lens, create a project and an ingestion key, and put it in `.env` as `ANVIA_LENS_PUBLIC_KEY` and `ANVIA_LENS_SECRET_KEY`. Set `ANVIA_LENS_BASE_URL=http://host.docker.internal:4100` for the API in Docker (`http://localhost:4100` for `pnpm --filter api dev`). The API needs all three once any is set. Run `pnpm stack:up` again.

## Build the mobile app

The app is built with the API address baked in (`VITE_API_URL`). Use an address the device can reach:

| Device                               | `VITE_API_URL`                     |
| ------------------------------------ | ---------------------------------- |
| Android emulator or BlueStacks       | `http://10.0.2.2:3000`             |
| iOS simulator                        | `http://localhost:3000`            |
| Real phone on the same Wi-Fi network | `http://<your computer's IP>:3000` |

### Android

```sh
cd apps/mobile
VITE_API_URL=http://10.0.2.2:3000 pnpm build
npx cap sync android
cd android
./gradlew assembleDebug           # needs JAVA_HOME (JDK 21) and ANDROID_HOME (Android SDK)
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.rukun.app/.MainActivity
```

For a signed release APK, create `apps/mobile/android/keystore.properties` pointing at your keystore (see [docs/rules/mobile.md](docs/rules/mobile.md)), then run `./gradlew assembleRelease` instead of `assembleDebug`; the APK is `app/build/outputs/apk/release/app-release.apk`.

On a real phone, turn on USB debugging and connect it; `adb devices` must list it. In BlueStacks, enable ADB in its settings.

### iOS simulator

```sh
cd apps/mobile
VITE_API_URL=http://localhost:3000 pnpm build
npx cap sync ios
npx cap run ios                   # pick a simulator from the list
```

Push notifications are Android only for now.

### Try it

Sign up in the app, create a family, then chat ("remind me to pay school fees on Friday") or attach a photo of a letter. Ten made-up documents to try are in `apps/api/evals/samples/` (the `.png` files).

## Development

Run the API on your machine instead of in Docker:

```sh
pnpm infra:up                              # Postgres + Qdrant only
pnpm --filter @apeii/db db:migrate         # apply migrations
pnpm --filter api dev                      # API on port 3000, reloads on change
```

Postgres listens on `localhost:54329` (database `apeii`, user and password `postgres`), Qdrant on `localhost:63333`. Stop the Docker API first (`pnpm stack:down`, then `pnpm infra:up`); both use port 3000.

Other apps:

```sh
pnpm --filter platform dev                 # web app on port 5173
pnpm --filter mobile dev                   # mobile app in the browser (5174 when 5173 is taken)
pnpm runner:run "hello"                    # the agent in the terminal (--session, --model)
```

Tests and checks:

```sh
pnpm --filter api test                     # vitest; needs pnpm infra:up
pnpm eval                                  # 35 eval cases, see docs/decision/0015-evals.md
pnpm lint                                  # oxlint
pnpm format                                # oxfmt
```

## Other deployments

- Cloud services instead of the containers: Cloudflare R2 for photos, Supabase for Postgres and Qdrant Cloud for vectors ([decisions 0016 to 0018](docs/decision/README.md)). With them, family data leaves your server.
- The API image is published to GitHub Packages on every push to `main` ([decision 0019](docs/decision/0019-api-image-ghcr.md)), for running on a server such as one with Coolify.
- On Coolify, deploy `infra/docker-compose.api.yml` (Docker Compose build pack) and set its variables in Coolify ([decision 0021](docs/decision/0021-api-compose-for-coolify.md)).

## Docs

Rules and plans live in `docs/`: start at [docs/rules/README.md](docs/rules/README.md) and [docs/plan/build-plan.md](docs/plan/build-plan.md). Constraints for contributors and AI agents: [AGENTS.md](AGENTS.md).

> AGENTS.md rule: lebih baik menulis apa yang tidak boleh, daripada apa yang boleh

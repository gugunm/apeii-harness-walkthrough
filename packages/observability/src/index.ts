import { LensClient, type LensClientOptions } from '@anvia/lens'

const env = process.env

export function createLens(options: LensClientOptions = {}) {
  return new LensClient({
    // Empty values (as in .env.example) count as unset.
    baseUrl: env.ANVIA_LENS_BASE_URL || undefined,
    publicKey: env.ANVIA_LENS_PUBLIC_KEY || undefined,
    secretKey: env.ANVIA_LENS_SECRET_KEY || undefined,
    serviceName: env.ANVIA_LENS_SERVICE_NAME || 'apeii',
    environment: env.ANVIA_LENS_ENVIRONMENT || env.NODE_ENV || 'development',
    release: env.ANVIA_LENS_RELEASE || undefined,
    timeoutMs: 30_000,
    // 'full' exports prompts and responses, which may contain user data.
    captureMode: env.ANVIA_LENS_CAPTURE_MODE === 'full' ? 'full' : 'safe',
    captureMaxBytes: 262_144,
    // Lets local dev and CI run without Lens credentials.
    optional: true,
    ...options,
  })
}

export const lens = createLens()

export const observability = { observers: { tracing: lens.observer() } }

// Each pipeline stage (the Document Intake steps) becomes a span in Lens.
export const pipelineObservability = { observers: { tracing: lens.pipelineObserver() } }

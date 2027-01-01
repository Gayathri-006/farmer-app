// ======================================================
// AGRISEVA - CENTRAL GEMINI AI INTEGRATION
// ======================================================

export const geminiConfigured = () =>
  Boolean(process.env.GEMINI_API_KEY?.trim())

// ======================================================
// MODEL CONFIGURATION
// ======================================================

const routes = {

  quick: [
    'GEMINI_FAST_MODEL',
    'gemini-3.8-flash',
    'GEMINI_FAST_FALLBACK_MODEL'
  ],

  detailed: [
    'GEMINI_ANALYSIS_MODEL',
    'gemini-3.8-flash',
    'GEMINI_ANALYSIS_FALLBACK_MODEL'
  ],

  advanced: [
    'GEMINI_REPORT_MODEL',
    'gemini-3.8-flash',
    'GEMINI_REPORT_FALLBACK_MODEL'
  ],

  vision: [
    'GEMINI_VISION_MODEL',
    'gemini-3.8-flash',
    'GEMINI_VISION_FALLBACK_MODEL'
  ]
}

// ======================================================
// MODEL SELECTION
// ======================================================

export function geminiModel(mode = 'quick') {

  const [env, defaultModel] =
    routes[mode] || routes.quick

  return (

    process.env[env]?.trim() ||

    (
      mode === 'quick' &&
      process.env.GEMINI_MODEL?.trim()
    ) ||

    defaultModel
  )
}

export const modelModes = () =>

  [
    'quick',
    'detailed',
    'advanced'
  ].map(key => ({
    key,
    model: geminiModel(key)
  }))

// ======================================================
// UTILITIES
// ======================================================

const fail = (
  message,
  status = 503,
  extra = {}
) =>

  Object.assign(
    Error(message),
    {
      status,
      ...extra
    }
  )

const delay = ms =>

  new Promise(resolve =>
    setTimeout(resolve, ms)
  )

const validModel = model =>

  /^[a-zA-Z0-9._-]+$/.test(model)

// ======================================================
// READ PROVIDER RETRY DELAY
// ======================================================

function retryAfter(response) {

  const header =
    response.headers.get('retry-after')

  if (!header) {
    return null
  }

  const seconds = Number(header)

  const ms = Number.isFinite(seconds)

    ? seconds * 1000

    : Date.parse(header) - Date.now()

  return Number.isFinite(ms)

    ? Math.max(0, ms)

    : null
}

// ======================================================
// INDIVIDUAL GEMINI REQUEST
// ======================================================

async function request(
  model,
  payload,
  timeoutMs
) {

  const started = Date.now()

  const endpoint =

    'https://generativelanguage.googleapis.com/' +

    'v1beta/models/' +

    encodeURIComponent(model) +

    ':generateContent'

  let response
  let body

  // ----------------------------------------------------
  // Send request to Gemini
  // ----------------------------------------------------

  try {

    response = await fetch(endpoint, {

      method: 'POST',

      redirect: 'error',

      signal: AbortSignal.timeout(
        timeoutMs
      ),

      headers: {

        'Content-Type':
          'application/json',

        'x-goog-api-key':
          process.env.GEMINI_API_KEY.trim()
      },

      body: payload
    })

    body = await response.json()

  } catch (error) {

    if (
      response &&
      !response.ok
    ) {

      body = null

    } else if (
      response &&
      error.name === 'SyntaxError'
    ) {

      throw fail(

        'Gemini returned malformed output.',

        503,

        {
          retryable: true
        }
      )

    } else {

      throw fail(

        'Gemini network request failed or timed out.',

        503,

        {
          retryable: true
        }
      )
    }
  }

  // ====================================================
  // HANDLE GEMINI HTTP ERRORS
  // ====================================================

  if (!response.ok) {

    const http = response.status

    console.warn(
      '[Gemini HTTP]',
      {
        model,

        httpStatus: http,

        providerStatus:
          body?.error?.status,

        elapsedMs:
          Date.now() - started
      }
    )

    // --------------------------------------------------
    // Quota or rate-limit errors
    // --------------------------------------------------

    if (http === 429) {

      throw fail(

        'Gemini quota or rate limit reached. ' +

        'Check AI Studio project limits.',

        429
      )
    }

    // --------------------------------------------------
    // Authentication and permission errors
    // --------------------------------------------------

    if (
      http === 401 ||
      http === 403
    ) {

      throw fail(

        'Gemini API key or model access was rejected.'
      )
    }

    // --------------------------------------------------
    // Model availability
    // --------------------------------------------------

    if (http === 404) {

      throw fail(

        'Gemini model is unavailable. ' +

        'Verify configured model IDs.'
      )
    }

    // --------------------------------------------------
    // Invalid request
    // --------------------------------------------------

    if (http === 400) {

      throw fail(

        'Gemini rejected the request configuration ' +

        'or response schema.'
      )
    }

    // --------------------------------------------------
    // Temporary provider failures
    // --------------------------------------------------

    if (

      [
        408,
        500,
        502,
        503,
        504
      ].includes(http)

    ) {

      throw fail(

        'Temporary Gemini service failure.',

        503,

        {
          retryable: true,

          retryAfter:
            retryAfter(response)
        }
      )
    }

    // Other HTTP failures

    throw fail(

      'Gemini request rejected (HTTP ' +

      http +

      ').'
    )
  }

  // ====================================================
  // EXTRACT AI GENERATED CONTENT
  // ====================================================

  const candidate =
    body?.candidates?.[0]

  const raw =

    candidate

      ?.content

      ?.parts

      ?.filter(part =>

        !part.thought &&

        typeof part.text === 'string'
      )

      .map(part => part.text)

      .join('')

  // Reject blocked or incomplete results

  if (

    candidate?.finishReason !== 'STOP' ||

    !raw ||

    raw.length > 150000

  ) {

    throw fail(

      'Gemini returned incomplete or blocked output.'
    )
  }

  // ====================================================
  // VALIDATE JSON
  // ====================================================

  let output

  try {

    output = JSON.parse(raw)

    if (

      !output ||

      typeof output !== 'object' ||

      Array.isArray(output)

    ) {
      throw Error()
    }

  } catch {

    throw fail(

      'Gemini returned malformed output.',

      503,

      {
        retryable: true
      }
    )
  }

  // ====================================================
  // LOG SUCCESSFUL AI USAGE
  // ====================================================

  console.info(

    '[Gemini success]',

    {

      model,

      elapsedMs:
        Date.now() - started,

      promptTokens:
        body.usageMetadata?.promptTokenCount,

      outputTokens:
        body.usageMetadata?.candidatesTokenCount,

      totalTokens:
        body.usageMetadata?.totalTokenCount
    }
  )

  // Save the actual model used for generation

  return {
    model,
    output
  }
}

// ======================================================
// CONCURRENT AI REQUEST CONTROL
// ======================================================

let inFlight = 0

const MAX_IN_FLIGHT = 2

// ======================================================
// MAIN GEMINI GENERATION FUNCTION
// ======================================================

export async function geminiJSON(

  instructions,

  data,

  images = [],

  options = {}

) {

  // ----------------------------------------------------
  // Validate API configuration
  // ----------------------------------------------------

  if (!geminiConfigured()) {

    throw fail(

      'Set GEMINI_API_KEY in server/.env, ' +

      'then restart the backend.'
    )
  }

  // ----------------------------------------------------
  // Determine analysis mode
  // ----------------------------------------------------

  const mode =

    options.mode ||

    (
      images.length
        ? 'vision'
        : 'detailed'
    )

  const route =
    routes[mode] || routes.quick

  // ----------------------------------------------------
  // Get primary and fallback models
  // ----------------------------------------------------

  const models = [

    ...new Set(

      [

        geminiModel(mode),

        process.env[route[2]]?.trim()

      ].filter(Boolean)
    )
  ]

  // Validate model names

  if (

    models.some(model =>
      !validModel(model)
    )

  ) {

    throw fail(
      'Invalid Gemini model ID.'
    )
  }

  // ====================================================
  // BUILD REQUEST PAYLOAD
  // ====================================================

  const payload = JSON.stringify({

    systemInstruction: {

      parts: [

        {

          text:

            instructions +

            '\nReturn valid JSON only, ' +

            'with no Markdown.'
        }
      ]
    },

    contents: [

      {

        role: 'user',

        parts: [

          {
            text: JSON.stringify(data)
          },

          // Support crop protection image analysis

          ...images.map(image => ({

            inlineData: {

              mimeType: 'image/jpeg',

              data: image.toString(
                'base64'
              )
            }
          }))
        ]
      }
    ],

    generationConfig: {

      responseMimeType:
        'application/json',

      maxOutputTokens:

        mode === 'advanced'

          ? 16384

          : 8192,

      // Preserve module-specific JSON schemas

      ...(

        options.schema

          ? {

              responseJsonSchema:
                options.schema
            }

          : {}
      )
    }
  })

  // ====================================================
  // LIMIT SIMULTANEOUS AI REQUESTS
  // ====================================================

  if (
    inFlight >= MAX_IN_FLIGHT
  ) {

    throw fail(

      'AI service is busy. ' +

      'Please try again shortly.',

      429
    )
  }

  inFlight++

  // Total request timeout

  const deadline =

    Date.now() +

    (
      options.timeoutMs ||
      120000
    )

  // Maximum total attempts per gateway call

  const maxAttempts = 3

  // ====================================================
  // AUTOMATIC RETRY AND MODEL FALLBACK
  // ====================================================

  try {

    for (

      let attempt = 0;

      attempt < maxAttempts;

      attempt++

    ) {

      const remaining =

        deadline - Date.now()

      if (remaining <= 0) {
        break
      }

      // Alternate between configured models

      const model =

        models[
          attempt % models.length
        ]

      // Reserve time for further attempts

      const timeout =

        attempt < maxAttempts - 1

          ? Math.max(

              1,

              Math.floor(
                remaining * 0.65
              )
            )

          : remaining

      try {

        return await request(

          model,

          payload,

          timeout
        )

      } catch (error) {

        // Do not blindly retry quota, access or
        // invalid-request errors.

        if (!error.retryable) {

          throw error
        }

        // Exponential backoff with random jitter

        const wait = Math.max(

          1000 * 2 ** attempt +

          Math.floor(
            Math.random() * 300
          ),

          error.retryAfter ?? 0
        )

        // Stop when remaining time is insufficient

        if (

          attempt === maxAttempts - 1 ||

          deadline - Date.now() < wait + 8000

        ) {
          break
        }

        console.warn(

          '[Gemini automatic retry]',

          {

            attempt: attempt + 1,

            from: model,

            to:

              models[
                (attempt + 1) %
                models.length
              ],

            waitMs: wait
          }
        )

        await delay(wait)
      }
    }

    // All permitted generation attempts exhausted

    throw fail(

      'Gemini service could not complete ' +

      'this analysis. No new AI report was saved. ' +

      'Please retry later.'
    )

  } finally {

    inFlight--
  }
}
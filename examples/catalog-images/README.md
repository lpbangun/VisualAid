# Optional real adapters

`adapters.mjs` exports host-only examples. Importing it does not make requests or read environment variables. The offline library and its tests do not use these adapters.

- `createCommonsSearch({userAgent})` queries Wikimedia Commons and fetches an eligible original PNG. Supply an identifying User-Agent with contact information. The example accepts only explicit CC BY 4.0 or CC0 metadata and plain-text attribution; it skips JPEG and HTML-formatted creator fields. The library independently checks the exact returned bytes and applies the existing allowlist.
- `generateWithOpenAI` calls the OpenAI Images API for one fixed-size PNG. `judgeWithOpenAI` calls a vision-capable model through Chat Completions. They read `OPENAI_API_KEY` only when called. Do not ship the key or these adapter functions to the browser. Both calls may incur charges. The vision response is validated by VisualAid, not trusted merely because JSON mode was requested.

Opt in only from authorized host code. Review what data may be sent to a provider and ensure any found material is cleared for model ingestion as well as display. See `src/catalog/images/README.md` for the host hooks, subject/annotation contracts and decoder limits. The examples were not exercised against live services.

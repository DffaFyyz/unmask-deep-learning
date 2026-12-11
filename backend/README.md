# Unmask backend

This FastAPI service provides API health and hosts an internal face preprocessor backed by the verified local YuNet model. The API can start without the deployment files, datasets, or a GPU. There is no public upload or analysis endpoint yet.

## Local setup

Install [uv](https://docs.astral.sh/uv/getting-started/installation/), then run these commands from the Unmask repository root:

```bash
cd backend
uv python install 3.12
uv sync --locked
cp .env.example .env # optional, for local overrides
uv run --locked uvicorn app.main:create_app --factory --reload
```

The backend targets Python 3.12. The locked preprocessing runtime is `opencv-python-headless==4.14.0.94` (`cv2 4.14.0`), `Pillow==13.0.0`, and `numpy==2.1.3`. These match the versions recorded by Notebook 03 and have Python 3.12-compatible Linux wheels. PyTorch, timm, and multipart uploads will be added in later phases.

Run backend commands from `backend/` so Pydantic Settings reads `backend/.env`. Process environment variables take precedence over `.env`, then application defaults apply. Invalid settings stop startup with a configuration error.

| Setting               | Default       | Purpose                                                                                              |
| --------------------- | ------------- | ---------------------------------------------------------------------------------------------------- |
| `UNMASK_ENVIRONMENT`  | `development` | Use `development`, `test`, or `production`.                                                          |
| `UNMASK_CORS_ORIGINS` | See below     | JSON array of exact browser origins, with no path, trailing slash, or wildcard. Use `[]` to disable. |
| `UNMASK_LOG_LEVEL`    | `INFO`        | Application log level: `DEBUG`, `INFO`, `WARNING`, `ERROR`, or `CRITICAL`.                           |

`UNMASK_ARTIFACT_DIR` overrides the default `backend/weights/` location. Relative paths resolve from the working directory. Scientific settings come from the hash-verified deployment JSON, with no environment-variable overrides.

`UNMASK_MAX_IMAGE_PIXELS` defaults to `20000000` and bounds both the decoded source and the expanded crop before resizing. The compressed byte limit is fixed at 10 MB (`10,000,000` bytes), matching the Detector.

Development allows `http://localhost:5173` and `http://127.0.0.1:5173`, matching Vite's default port. Test and production default to an empty allowlist. Set `UNMASK_ENVIRONMENT=production` and supply the deployed frontend's exact origin if it is served separately. CORS does not allow credentials.

Uvicorn defaults to `127.0.0.1:8000`. Use its `--host`, `--port`, and `--log-level` options for server settings. Application logs use Python's standard logging and include startup, shutdown, and unexpected exceptions. Future analysis logs must omit uploaded image content and unnecessary personal information.

## Health and API documentation

```bash
curl --fail http://127.0.0.1:8000/api/v1/health
```

```json
{
  "status": "ok",
  "name": "Unmask",
  "version": "0.1.0",
  "environment": "development",
  "inference_ready": false
}
```

HTTP 200 means the API is live. Startup verifies the deployment files and initializes one reusable YuNet detector per process. Missing, mismatched, or unloadable artifacts generate a server-side warning and leave health available. `inference_ready` stays `false` even when YuNet starts successfully, because classification is not initialized.

- Swagger UI: <http://127.0.0.1:8000/docs>
- ReDoc: <http://127.0.0.1:8000/redoc>
- OpenAPI schema: <http://127.0.0.1:8000/openapi.json>

API errors use `{"error":{"code":"…","message":"…","details":null}}`. Application errors can supply safe details. Request validation and unexpected exceptions use generic public messages. HTTP exceptions keep their status and headers. Exceptions and stack traces stay out of API responses.

## Layout and checks

- `app/main.py` assembles FastAPI and CORS. `app/core/` owns settings, lifespan, logging, and error handling.
- `app/api/` holds versioned routes. `app/schemas/` defines typed responses.
- `app/ml/` holds artifact verification, scientific settings, image decoding, YuNet, and the in-memory face preprocessor. `scripts/artifacts.py` provisions and verifies the files listed in `weights/artifact_manifest.json`.
- `tests/unit/` covers artifacts, validation, geometry, and normalization. `tests/integration/` exercises API startup and health without requiring deployed weights.

```bash
uv lock --check
uv run --locked pytest
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy
```

## Inspect a local image with real YuNet

```bash
uv run --locked python -m scripts.artifacts verify
uv run --locked python -m scripts.inspect_face /path/to/still-image.png
uv run --locked python -m scripts.inspect_face /path/to/still-image.png --output /path/to/new-crop.jpg
```

The command uses the same in-memory service as the backend and requires the verified files. It reports the upright source dimensions, real face box and confidence, intended crop square, clipped source region, padding, prepared image size, model input shape, and timings. It saves nothing unless you pass `--output`, which must point to a new file.

See the [research handoff](RESEARCH_HANDOFF.md) for preprocessing order, parity results, and remaining checks. Classification, Grad-CAM, and the analysis API remain separate phases.

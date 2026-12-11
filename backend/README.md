# Unmask backend

This FastAPI service provides API health and internal still-image classification using the verified YuNet and EfficientNet-B0 E3 models. The API can start without the deployment files, datasets, or a GPU. There is no public upload or analysis endpoint yet.

## Local setup

Install [uv](https://docs.astral.sh/uv/getting-started/installation/), then run these commands from the Unmask repository root:

```bash
cd backend
uv python install 3.12
uv sync --locked
cp .env.example .env # optional, for local overrides
uv run --locked uvicorn app.main:create_app --factory --reload
```

The backend targets Python 3.12. The lock uses PyTorch `2.11.0` and torchvision `0.26.0` from the explicit PyTorch CPU index, and timm `1.0.30`. On Linux, the installed PyTorch pair has the `+cpu` build suffix and does not install CUDA runtime packages. Preprocessing still uses OpenCV Headless `4.14.0.94`, Pillow `13.0.0`, and NumPy `2.1.3`.

Run backend commands from `backend/` so Pydantic Settings reads `backend/.env`. Process environment variables take precedence over `.env`, then application defaults apply. Invalid settings stop startup with a configuration error.

| Setting               | Default       | Purpose                                                                                              |
| --------------------- | ------------- | ---------------------------------------------------------------------------------------------------- |
| `UNMASK_ENVIRONMENT`  | `development` | Use `development`, `test`, or `production`.                                                          |
| `UNMASK_CORS_ORIGINS` | See below     | JSON array of exact browser origins, with no path, trailing slash, or wildcard. Use `[]` to disable. |
| `UNMASK_LOG_LEVEL`    | `INFO`        | Application log level: `DEBUG`, `INFO`, `WARNING`, `ERROR`, or `CRITICAL`.                           |

`UNMASK_ARTIFACT_DIR` overrides the default `backend/weights/` location. Relative paths resolve from the working directory. Scientific settings come from the hash-verified deployment JSON, with no environment-variable overrides.

`UNMASK_MAX_IMAGE_PIXELS` defaults to `20000000` and bounds both the decoded source and the expanded crop before resizing. The compressed byte limit is fixed at 10 MB (`10,000,000` bytes), matching the Detector.

`UNMASK_INFERENCE_DEVICE` defaults to `cpu`. Explicitly setting it to `cuda` selects `cuda:0` on a compatible GPU runtime. A failed CUDA request leaves inference unavailable instead of falling back to CPU.

Development allows `http://localhost:5173` and `http://127.0.0.1:5173`, matching Vite's default port. Test and production default to an empty allowlist. Set `UNMASK_ENVIRONMENT=production` and supply the deployed frontend's exact origin if it is served separately. CORS does not allow credentials.

Uvicorn defaults to `127.0.0.1:8000`. Use its `--host`, `--port`, and `--log-level` options for server settings. Application logs use Python's standard logging and include startup, shutdown, and unexpected exceptions. Future analysis logs must omit uploaded image content and unnecessary personal information.

### Optional CUDA environment

Keep the default environment on the CPU lock. For a Linux host with a compatible NVIDIA GPU and CUDA 13 driver, use a separate environment and replace only its PyTorch pair with matching CUDA builds:

```bash
UV_PROJECT_ENVIRONMENT=.venv-cuda uv sync --locked --no-dev
uv pip install --python .venv-cuda/bin/python --index https://download.pytorch.org/whl/cu130 \
  'torch==2.11.0+cu130' 'torchvision==0.26.0+cu130'
UNMASK_INFERENCE_DEVICE=cuda .venv-cuda/bin/python -m scripts.predict --verify-only
UNMASK_INFERENCE_DEVICE=cuda .venv-cuda/bin/python -m uvicorn app.main:create_app --factory
```

The CUDA overlay is separate from the CPU lock. Invoke its interpreter directly so `uv run` does not resync it to CPU. Wheel resolution was checked, but CUDA execution was not tested on this host. Classification uses FP32 on either device; the research evaluation used T4 FP16 autocast.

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
  "inference_ready": true
}
```

HTTP 200 means the API is live. `inference_ready` becomes `true` only after startup verifies the deployment artifacts, initializes YuNet, strictly loads EfficientNet-B0 E3, and validates a warm-up pass. Missing or invalid artifacts, an unavailable device, or a failed warm-up leave the API live with `inference_ready: false`. Readiness covers internal classification. Grad-CAM and public analysis endpoints are still pending.

- Swagger UI: <http://127.0.0.1:8000/docs>
- ReDoc: <http://127.0.0.1:8000/redoc>
- OpenAPI schema: <http://127.0.0.1:8000/openapi.json>

API errors use `{"error":{"code":"…","message":"…","details":null}}`. Application errors can supply safe details. Request validation and unexpected exceptions use generic public messages. HTTP exceptions keep their status and headers. Exceptions and stack traces stay out of API responses.

## Layout and checks

- `app/main.py` assembles FastAPI and CORS. `app/core/` owns settings, lifespan, logging, and error handling.
- `app/api/` holds versioned routes. `app/schemas/` defines typed responses.
- `app/ml/` holds artifact verification, scientific settings, preprocessing, and inference. `scripts/artifacts.py` provisions and verifies the files listed in `weights/artifact_manifest.json`.
- `tests/unit/` covers preprocessing, torchvision parity, strict loading, and classification. `tests/integration/` exercises API startup and health without requiring deployed weights.

```bash
uv lock --check
uv run --locked pytest
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy
```

## Verify or run the real models

```bash
uv run --locked python -m scripts.artifacts verify
uv run --locked python -m scripts.predict --verify-only
uv run --locked python -m scripts.predict /path/to/still-image.png
uv run --locked python -m scripts.inspect_face /path/to/still-image.png
```

`predict` runs both in-memory services and reports detection confidence separately from classification confidence. It returns both probabilities from FP32 softmax and predicts Fake when the unrounded Fake score is at least `0.5`. The score is not proof of authenticity. The command saves no images. `inspect_face` reports crop geometry and can write the prepared JPEG if passed `--output /path/to/new-crop.jpg`.

The opt-in historical comparison uses the small, verified local validation shard in the research repository:

```bash
OMP_NUM_THREADS=2 MKL_NUM_THREADS=2 uv run --locked python -m scripts.check_prediction_parity --research-root /path/to/research
```

See the [research handoff](RESEARCH_HANDOFF.md) for reconstruction, parity results, and the historical score difference that makes this diagnostic exit nonzero.

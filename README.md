# Unmask

Home introduces the research and preprocessing pipeline. The Detector at `/detect` works locally for image previews and opt-in development demos. `/methodology` is an interactive research journal. `/evaluation` is the interactive experiment report.

The React frontend and its npm commands stay at the repository root. The FastAPI service lives in [`backend/`](backend/README.md) and runs separately with uv. Its first endpoint reports API health. The Detector does not call it yet.

## Setup

Use npm with Node.js 22.13+ (22.x) or 24+.

```sh
npm ci
npm run dev
```

Once the Detector is connected to FastAPI, copy the root `.env.example` to `.env.local` and set `VITE_API_BASE_URL`. Restart Vite after changing it. Axios uses a 30-second timeout. If the variable is unset, relative requests use the frontend origin. Vite exposes `VITE_` variables to the browser, so keep secrets out of them.

| Command                | Purpose                       |
| ---------------------- | ----------------------------- |
| `npm run dev`          | Start Vite in development     |
| `npm run build`        | Type-check and bundle `dist/` |
| `npm run preview`      | Serve the built files locally |
| `npm run typecheck`    | Check TypeScript              |
| `npm test`             | Run frontend unit tests       |
| `npm run lint`         | Run ESLint                    |
| `npm run format`       | Format files with Prettier    |
| `npm run format:check` | Check formatting              |

## Home assets and research

- `src/features/home/assets/portrait.webp` is a reframed 320 × 320 version of NASA's Eileen Collins portrait ([original](https://flic.kr/p/r9qvLn), [scikit-image public-domain source and attribution](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut)). The demo uses the photo only to illustrate preprocessing. It makes no claim about NASA endorsement or the model's prediction.
- `portrait-crop.webp` is the corresponding 224 × 224 RGB crop. The project YuNet model (`face_detection_yunet_2023mar.onnx`, score threshold 0.6, NMS 0.3) was run offline on the reframed WebP. The face box and separate crop region are in `src/features/home/portrait-demo.ts`. Crop preparation uses the 25% margin and cubic upsampling from Notebook 03. The browser replays these assets without contacting the Detector service.
- The public challenge has no approved pairs. `src/features/home/challenge-data.ts` expects a locally imported portrait for each class, neutral alt text, and a source and usage-rights record for each image. Add pairs only when the source establishes both the label and permission for public redistribution. No DeepFakeFace photographs are shipped by this app. To review the interaction with explicitly scripted illustrations, set `VITE_HOME_CHALLENGE_FIXTURES=true` in `.env.local` and restart Vite. This switch only works in development.
- `src/features/research/research-data.ts` centralizes the experimental setup and the verified E3 results. The research workspace's `experiment-results-analysis.md` documents the setup and selection. The metric source is Notebook 09 Phase B's `test_metrics.csv`, row `test / E3 / default`, matched against its `evaluation_config.json`.

## Methodology research journal

- `src/features/research/` contains typed dataset aggregates, model and run configurations, the locked evaluation policy, and human-readable source references. Dataset aggregates come from the Notebook 03 finalization files. Notebook 02's exploratory results remain separate.
- `src/features/methodology/` contains the chapters, chapter navigation, and figures. Sample IDs and relationships in the duplicate, grouping, and splitting figures are teaching examples. The face walkthrough reuses the credited Home portrait and matching offline crop. Notebook files, dataset images, and model weights are not bundled.

## Evaluation experiment report

`src/features/evaluation/` contains the editorial sections and interactive SVG and HTML figures. `src/features/research/evaluation/` contains typed report data. The report uses original run metrics for training and Notebook 09 metrics for reproduced validation and held-out comparisons.

To refresh or check the derived files, point the Python standard-library extractor at the local research workspace:

```sh
python3 scripts/extract-evaluation.py "<research workspace>" --check
```

Omit `--check` to regenerate the JSON. The extractor reads the per-stage metrics, combined histories, summaries and validation comparisons for Notebooks 06–08 and the frozen configuration and evaluation outputs for Notebook 09. It checks the saved predictions against both frozen policies and cross-checks the per-category counts. ROC and reversed PR exports share the same operating points here: the extractor verifies every coordinate before packing false-positive and true-positive count increments as unsigned variable-length integers. The lazy report includes the default test curves and loads the validation curves only when requested. Decoding restores the original coordinates with no point sampling or smoothing. No per-image predictions, paths, photos or thresholds along the curves are shipped. The frozen policy thresholds are retained at full precision.

## Detector development demo

Set `VITE_DETECTOR_MOCK=true` in `.env.local` and restart `npm run dev`. Visit `/detect`, select **Window portrait** or **Studio portrait**, then choose **Analyze image**. Use **Test error scenarios** to explore no-face, multiple-face, request failure, and timeout states. Successful fixtures show a simulated Real or Fake result; Grad-CAM is unavailable for both.

The sample scenes are illustrations authored for Unmask, with source SVGs and matching 224 × 224 WebP crops in `src/features/detector/dev/assets/`. They are unrelated to DeepFakeFace, and their labels and coordinates are scripted. Uploads are preview-only until FastAPI is connected. Fixture code and assets are excluded from production even if the mock flag is set during the build.

### FastAPI handoff

Implement the `AnalysisService` in [`analysis-service.ts`](src/features/detector/analysis-service.ts) using the shared Axios client and pass through the supplied abort signal. The endpoint and response schema are still provisional. The adapter should map backend results into [`analysis-contract.ts`](src/features/detector/analysis-contract.ts):

- Return source dimensions and pixel rectangles in the same upright, EXIF-oriented coordinate space as the browser preview, including mirrored orientations. If the service uses different pixel axes, return or translate to a display-aligned source; a matching size alone cannot detect mirroring.
- Return the face box separately from the in-source extraction rectangle, plus the actual prepared crop image (224 × 224 RGB for EfficientNet-B0). The rectangle locates the content before any out-of-frame padding. Supply displayable asset URLs or extend the adapter to own and release temporary artifact URLs if the API returns blobs.
- Return the predicted class, Real/Fake scores and predicted-class confidence as values from 0 to 1, model/input metadata, and the decision threshold if provided. Face confidence, Grad-CAM, and backend timings are optional. Report timings in milliseconds and label what the backend measured.
- Map no-face, multiple-faces, timeout, unavailable, and generic failures to structured error codes. The UI sends one request per explicit action, then replays the returned artifacts independently.

## Architecture

- `src/App.tsx` declares `/`, `/detect`, `/methodology`, `/evaluation`, and a wildcard. `src/layouts/RootLayout.tsx` renders navigation and the route outlet. A production host needs to serve `index.html` for client-side routes on direct visits.
- `src/pages/` holds thin route components. Add domain code under [`src/features/`](src/features/README.md).
- Following the HIMTI references, `src/config/` holds route metadata, the Axios client, and the shared Query Client. `src/main.tsx` mounts `QueryClientProvider`. Use local React state for UI state and TanStack Query for server state.
- Application-wide components go in `src/components/common/`. `components.json` tells shadcn where to generate primitives and points to the Tailwind v4 tokens in `src/index.css` and `cn()` in `src/lib/utils.ts`.
- Use `@/` for source imports, named exports where practical, PascalCase for React components, and camelCase for hooks and functions. Create shared folders when they have a file to hold.

## Adding shadcn/ui primitives

Run `npx shadcn@4.24.1 add <component>` from the frontend root.

If npm 12 returns `EALLOWSCRIPTS` during the CLI's dependency install, use this command on Linux or macOS (replace `button` as needed):

```sh
npm exec --yes --package=shadcn@4.24.1 -- env -u npm_config_allow_scripts shadcn add button
```

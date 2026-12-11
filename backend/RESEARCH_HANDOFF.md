# E3 research handoff

Unmask will deploy EfficientNet-B0 E3 with the approved default threshold of `0.5`. Use `weights/artifact_manifest.json` as the local checksum authority. Research paths in this document are relative to the separate research workspace.

## Provenance and provisioning

| Local file                          |      Bytes | Source of expected SHA-256                                                       |
| ----------------------------------- | ---------: | -------------------------------------------------------------------------------- |
| `efficientnet_b0_e3_state_dict.pt`  | 16,329,455 | Notebook 09 Phase B completion marker and deployment JSON                        |
| `face_detection_yunet_2023mar.onnx` |    232,589 | Notebook 03 pin, saved preprocessing checkpoint, and Notebook 09 deployment JSON |
| `deployment_config.json`            |     15,653 | Notebook 09 Phase B completion marker                                            |

The export lives under `result/model-evaluation/phase_b/deployment/`. Phase A and Phase B `evaluation_config.json` both hash to `a5397c17548d1f586e31e443f81aff5c969dc55a52e33289da668ef5516a20a4`, matching the export's `approved_config_sha256`. That lock identifies E3 Stage 2 epoch 6, backbone LR `0.0001`, and the default threshold. E3's validation-F1 threshold `0.3394990861415863` is a reporting policy only.

The original checkpoint was `result/effnetb0/results/efficientnet_b0_e3_e4/stage2/lr_1e-4/best.pt` (`ab11efb060569666d1f9875da63ea7b689759a1c6d822f8df4465187bf8b7555`). Its run marker, locked checkpoint identity, and export agree. `scripts/dff_model_evaluation.py::export_deployment` saved the reconstructed FP32 model's CPU state dict without the optimizer, scaler, or training wrapper. Static inspection of the verified archive with `zipfile` and `pickletools` showed classifier weight `[2, 1280]` and bias `[2]`. No pickle was executed and no weights were loaded into PyTorch. Integer bookkeeping buffers coexist with float32 parameters.

The local YuNet copy matches the research digest. Its [pinned OpenCV Zoo revision](https://huggingface.co/opencv/opencv_zoo/resolve/39a1451d0f9b23fc4ebaed06a277127efa0374d0/models/face_detection_yunet/face_detection_yunet_2023mar.onnx) is independently recorded in `data/results/__huggingface_repos__.json`. If you don't have the binary, obtain that exact file and pass it explicitly. Neither startup nor provisioning downloads anything.

From `backend/`, after `uv sync --locked`:

```bash
uv run --locked python -m scripts.artifacts provision \
  --research-root /path/to/research \
  --yunet /path/to/face_detection_yunet_2023mar.onnx
uv run --locked python -m scripts.artifacts verify
```

Provisioning verifies local sources and staged copies, leaves matching files in place, and refuses to replace mismatched files. Move a corrupt copy out of the destination before retrying. Only the manifest is tracked. For an alternate location, pass `--directory /path/to/artifacts` before the subcommand and set `UNMASK_ARTIFACT_DIR` to the same directory for FastAPI. Put alternate assets outside the repository or under ignored `backend/runtime/`. The API and `verify` command need no access to the research workspace once provisioned. Verify artifact licenses and dataset terms before distribution.

## Original pipeline, in order

**Raw image to prepared crop.** The “Process a single job with the original CPU crop” section of `notebooks/03_face_preprocessing_full.ipynb` and its pilot counterpart `notebooks/03-face-preprocessing-pilot.ipynb` define this path.

1. Read source ZIP member bytes, verify their hash, and open with `PIL.Image.open(BytesIO(...))`. Log source dimensions before orientation correction. Apply `ImageOps.exif_transpose(image).convert("RGB")` and create an RGB NumPy array. This applies EXIF rotations and reflections before detection and cropping.
2. Create `cv2.FaceDetectorYN` with the pinned ONNX, empty config, initial size `(320, 320)`, score threshold `0.6`, NMS threshold `0.3`, `top_k=5000`, `DNN_BACKEND_OPENCV`, and `DNN_TARGET_CPU`.
3. Compute `scale = min(1.0, 640 / max(h, w))` from the upright image, with each detector dimension `max(1, round(original_dimension * scale))`. Resize RGB using OpenCV's default `INTER_LINEAR`, convert to BGR, then `setInputSize((resized_width, resized_height))` before detection. The detector resize is separate from the crop pixels.
4. No detection returns no crop. For multiple detections, research selects the greatest `box_width × box_height` in detector pixels. The first four YuNet values are top-left `(x, y, width, height)`. Divide all four by the **same nominal scale** even when dimension rounding changes the actual axis ratios. Keep float coordinates through crop geometry.
5. Compute `side = max(1, round(max(box_width, box_height) * (1 + 2 * 0.25)))`. Center it at `(x + box_width / 2, y + box_height / 2)`. Round the upper-left coordinates with Python `round` (ties to even). Obtain the other edges by **adding** the integer side, without rounding them independently.
6. Intersect the square with the upright image and slice the original RGB array at half-open edges. Reject an empty intersection. Pad the missing extent at each edge with `cv2.BORDER_REPLICATE` before resizing. Keep the raw detector box and the clipped pre-padding crop rectangle distinct.
7. Resize the padded square to `224 × 224` with `INTER_AREA` only when `side > 224`, otherwise `INTER_CUBIC`. The crop stays RGB. Use `Image.fromarray` and Pillow JPEG encoding with quality `92`, subsampling `0` (4:4:4), and the other encoder defaults. Notebook 03 hashes the encoded JPEG bytes.

**Prepared crop to classification.** `scripts/dff_model_evaluation.py::extract_crops`, `load_model`, `predict`, and `export_deployment`, plus `scripts/dff_training_benchmark.py::CropDataset` and `make_transform`, define the Notebook 09 path.

8. Reopen the prepared JPEG with Pillow and convert to RGB. For raw-image parity, reproduce that encode/decode round-trip in memory before tensor conversion. A visually equivalent unencoded or WebP crop may give different pixels. Evaluation applied no further geometry transforms or training augmentation.
9. `ToTensor` converts RGB uint8 from HWC to float32 CHW, scaling by `255` into `[0, 1]`. Normalize with mean `(0.485, 0.456, 0.406)` and std `(0.229, 0.224, 0.225)`. The batched input is `N × 3 × 224 × 224`.
10. Reconstruct `timm.create_model("efficientnet_b0.ra_in1k", pretrained=False, num_classes=2)`. The training factory replaced the ImageNet head. Evaluation reconstructed the two-output model directly (4,010,110 parameters). The future loader should verify the files first, read the plain state dict with `weights_only=True` and CPU mapping, load it strictly, and put the FP32 model in evaluation mode. No ImageNet download is needed.
11. Notebook 09 ran the forward pass in inference mode with T4 FP16 autocast, then cast logits to FP32 **before** softmax. The Fake score is `softmax(logits, dim=1)[:, 1]`. Class `0` is Real and `1` is Fake. Predict Fake for `fake_score >= 0.5`, including equality. This differs from training argmax at an exact tie.

## Application policy and dependency baseline

- The application accepts one JPEG, PNG, or WebP still image up to 10 MB. It bounds the decoded source and the expanded crop by the configured pixel limit before allocating the corresponding pixel arrays. It rejects corrupt, truncated, animated, and multi-frame inputs; it checks PNG chunk integrity and WebP canvas dimensions before decoding. As in research, Pillow converts grayscale to RGB and discards alpha without compositing. EXIF correction includes reflections.
- Unmask requires exactly one YuNet detection. Zero detections return `NO_FACE_DETECTED`; more than one returns `MULTIPLE_FACES_DETECTED`. A single reported detection does not prove there is only one person in the image. Malformed detector geometry fails preprocessing. Research selected the largest detected face; the imported JSON preserves that policy.
- `src/features/detector/analysis-contract.ts` expects geometry on the upright source, with the face and clipped crop rectangles separate. Notebook 03 already transposes the raw image, but its log dimensions are pre-transpose. Notebook 09 decodes the already upright prepared JPEG without another transpose. Check browser/backend alignment for rotations and reflections, including square uploads where dimensions alone cannot detect an error. Define any UI clipping of the detector box without changing crop arithmetic.
- Application inference will be CPU-first (FP32), with optional CUDA and automatic Grad-CAM for each success. These policies stay outside the original scientific JSON.

Notebook 03's saved `data/results/dff_full/test-01/checkpoint.json` records OpenCV `4.14.0`, Pillow `13.0.0`, and NumPy `2.1.3`. Start parity work with these versions. Prefer a matching headless OpenCV wheel and confirm that its DNN CPU backend supports this March 2023 ONNX and `FaceDetectorYN.setInputSize`. The marker records `cv2.__version__`, not the package variant, wheel revision, or codec build. No minimum older OpenCV version was established.

Notebook 09's `environment.json` and the E3 Stage 2 config record `timm==1.0.30`, PyTorch `2.11.0+cu130`, torchvision `0.26.0+cu130`, Pillow `13.0.0`, and NumPy `2.1.3`. Start with timm `1.0.30` and the matching PyTorch `2.11.0` / torchvision `0.26.0` CPU builds for Unmask's Python 3.12. Match CUDA wheels and drivers separately if CUDA is enabled. An earlier Kaggle preprocessing traceback shows Python 3.13, but the finalized checkpoint and Phase A/B environment records do not pin an interpreter. Confirm wheel compatibility and record the actual Python, OpenCV, NumPy, Pillow/libjpeg, torch, torchvision, and timm versions before locking ML dependencies.

## Parity test plan

1. **Raw-image cases.** Use `dff_prepared_audit/dff_full/finalize/full_processing_log.csv` and `prepared_balanced_manifest.csv` to select held-back validation samples with centered and off-center subjects, tall and wide images, edge padding, no face, and multiple faces. Join on split and category/path. Check source hash via `archive`/`zip_member` and prepared hash via `job`/`shard`/`tar_member`. The locally available `data/shards/dff-val-000.tar.bin` shard has 111 padded single-face retained examples, 106 retained multi-face examples, and seven no-detection attempts in the log; attempts with no detection have no stored crop. Original source ZIPs are not local; use the verified private Notebook 01 output. Test multi-face rejections separately from research's largest-face behavior.
2. **Geometry and pixels.** Notebook 03 logs face count, square side, padding flag, and prepared JPEG hash. It does not store detector boxes, padding offsets, resized arrays, or tensors. In the preprocessing phase, capture those intermediate references by running the unchanged reference path on a small private subset. Use fixed boxes and synthetic pixel grids to isolate geometry, and cover all borders, the 224 resize boundary, and EXIF rotations/reflections. Require exact geometry for fixed boxes. Compare JPEG hashes and decoded pixels in a matched codec environment; report cross-codec pixel differences separately. The credited NASA portrait and offline annotations in the frontend are useful for coordinate smoke tests, not full preprocessing references.
3. **Prepared crops to scores.** Join Phase A `E3_predictions.csv` by category/path to verified retained validation JPEGs. Compare tensor values with the research transform and run the same bytes through both model paths to isolate prediction from preprocessing. The closest Phase A E3 scores below and above `0.5` were `0.4996338` and `0.50097656`. Include those and examples well away from the boundary. Test synthetic scores below, equal to, and above `0.5` independently of hardware.
4. **Precision acceptance.** First compare matched-device FP32 runs to isolate implementation differences. For CPU FP32 versus historical T4 FP16, measure absolute score errors (including tail and maximum), class agreement, and near-threshold flips. Establish and document tolerances on a predefined validation parity subset before acceptance checks. Require agreement away from the justified error band. The band is for parity reporting and does not change the deployment threshold. Do not tune tolerances on Phase B or require bitwise score parity across runtimes.

## Step 03 verification

On Python 3.12, the runtime used OpenCV `4.14.0` via `opencv-python-headless==4.14.0.94`, Pillow `13.0.0` with libjpeg-turbo `3.2.0`, and NumPy `2.1.3`. The runtime versions match the research records. The historical libjpeg build is unknown.

For the controlled comparison, the original `prepare_face` function was extracted from Notebook 03 and executed unchanged against the same fixtures. Five synthetic single-face boxes exercised fractional rounding, portrait and landscape padding, reflected EXIF, `INTER_AREA`, and a crop whose side was exactly 224. The box, intended square, clipped region, padding, resized pixels, encoded JPEG bytes, and decoded pixels matched exactly. Sampled channels of the NumPy normalization matched the float32 scaling, subtraction, and division sequence. Full comparison against torchvision's tensor operations is deferred to Step 04.

The verified ONNX ran on the credited 512 × 512 [NASA portrait](https://flic.kr/p/r9qvLn) used for the frontend demo. YuNet returned one face with score `0.9323`; the resulting crop and JPEG also matched the unmodified notebook function. The same detector returned no face on a blank fixture and multiple faces on a composite containing two copies of the portrait. These are controlled runtime checks. Historical raw-image parity still requires the original ZIP members and intermediate references; prepared-crop score parity still requires EfficientNet-B0 inference.

## Step 04 prediction parity protocol

Use only retained validation crops in the verified local `val-00/dff-val-000.tar` shard and match them to Notebook 09 Phase A `E3_predictions.csv`. Join on category and relative path and verify the TAR and selected JPEG hashes. Select the four nearest saved scores on each side of `0.5`, the two most confident correct examples per category, and the most confident error per category. Deduplicate by research sample. This is a targeted diagnostic, not a new accuracy estimate. Decode prepared JPEGs directly; running YuNet again would change the input.

The same-runtime reference uses torchvision's `ToTensor` and `Normalize` and the Notebook 09 reconstruction (`pretrained=False`, `num_classes=2`, strict approved state dict, FP32 eval, FP32 softmax). Compare it to the backend on identical pixels. For saved T4 FP16 scores versus CPU FP32, flag any absolute Fake-score difference above `0.005`. This preselected diagnostic allowance corresponds to an absolute two-logit margin difference of `0.02` at the sigmoid's maximum slope of `0.25`; it is not a guarantee about FP16 error. Report max and mean score differences, class agreement, and any flips, including those inside the band around the frozen threshold. Never use the tolerance as a classification rule.

### Results

On Python `3.12.13` with PyTorch `2.11.0+cpu`, torchvision `0.26.0+cpu`, and timm `1.0.30`, the production loader strictly loaded the hash-verified E3 state dictionary using CPU mapping and `weights_only=True`. The two-class shape and finite logits passed warm-up. Prediction uses request-scoped `torch.inference_mode()`, so it does not disable gradients for future Grad-CAM work.

- **Tensor parity:** the synthetic RGB fixture and all 20 verified validation JPEGs matched torchvision exactly. Maximum and mean absolute differences were both `0`. No preprocessing changes were needed.
- **Same-runtime prediction parity:** independently reconstructing the Notebook 09 model from the approved export yielded identical CPU FP32 logits and probabilities on the 20 crops. Maximum absolute differences were both `0`.
- **Historical score diagnostic:** the 20 crops included all four source categories and seven saved misclassifications. CPU FP32 agreed with all 20 saved classes. Mean absolute Fake-score difference was `0.0022650`, and the maximum was `0.0137582`. Two Text-to-Image cases exceeded `0.005` without crossing the decision threshold: saved scores `0.47437248` and `0.47373334` became `0.48813072` and `0.48301739`. The diagnostic exits nonzero. The tolerance and deployment cutoff were kept unchanged.
- **Outlier investigation:** the largest CPU FP32 score difference between single-item and batched execution was `0.000002265`, too small to explain the historical outliers. A local CPU FP16-autocast probe moved both outlier scores closer to the saved scores, leaving absolute differences of `0.00676` and `0.00414`. This shows precision sensitivity. It does not reproduce the original T4 kernels or fully isolate the cause. The T4 FP16 runtime was unavailable locally.
- **End-to-end smoke:** the same permitted NASA portrait tested in Step 03 produced Real probability `0.9999998808`, Fake probability `0.00000009712`, and Real prediction confidence `0.9999998808` on CPU. Measured inference was about 20 ms in that run with `OMP_NUM_THREADS=2` and `MKL_NUM_THREADS=2`. The separate YuNet confidence was `0.9323273`. This is a functional check, not an accuracy claim.

Historical score checks covered one validation shard. Full validation, test evaluation, raw-dataset preprocessing parity, and CUDA execution were not run.

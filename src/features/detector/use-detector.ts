import { useMutation } from "@tanstack/react-query";
import { useEffect, useReducer, useRef, useState } from "react";
import {
  AnalysisError,
  type AnalysisInput,
  type DetectorSample,
} from "./analysis-contract";
import { analyzeImage, canAnalyzeImage } from "./analysis-service";
import { requestReducer } from "./detector-state";
import { prepareUpload, type PreparedImage } from "./image-validation";

type Selection = PreparedImage & { label: string; input: AnalysisInput };

export function useDetector() {
  const [image, setImage] = useState<Selection>();
  const [validating, setValidating] = useState(false);
  const [fileError, setFileError] = useState("");
  const [request, dispatch] = useReducer(requestReducer, { status: "ready" });
  const { mutateAsync, reset } = useMutation({
    mutationFn: ({
      input,
      signal,
    }: {
      input: AnalysisInput;
      signal: AbortSignal;
    }) => analyzeImage(input, signal),
    retry: false,
    gcTime: 0,
  });
  const ownedUrl = useRef<string>(undefined);
  const pendingImage = useRef<AbortController>(undefined);
  const pendingRequest = useRef<AbortController>(undefined);
  const requestId = useRef(0);

  useEffect(() => {
    return () => {
      pendingImage.current?.abort();
      pendingRequest.current?.abort();
      if (ownedUrl.current) URL.revokeObjectURL(ownedUrl.current);
    };
  }, []);

  function cancelAnalysis() {
    pendingRequest.current?.abort();
    pendingRequest.current = undefined;
    reset();
    dispatch({ type: "reset" });
  }

  function resetSelection() {
    pendingImage.current?.abort();
    pendingImage.current = undefined;
    setValidating(false);
    setFileError("");
    cancelAnalysis();
  }

  function replaceImage(selection?: Selection) {
    if (ownedUrl.current) URL.revokeObjectURL(ownedUrl.current);
    ownedUrl.current =
      selection?.input.kind === "upload" ? selection.url : undefined;
    setImage(selection);
  }

  async function selectFile(file: File) {
    resetSelection();
    const controller = new AbortController();
    pendingImage.current = controller;
    setValidating(true);
    try {
      const prepared = await prepareUpload(file, controller.signal);
      if (controller.signal.aborted) {
        URL.revokeObjectURL(prepared.url);
        return false;
      }
      replaceImage({
        ...prepared,
        label: file.name,
        input: { kind: "upload", file },
      });
      return true;
    } catch (error) {
      if (!controller.signal.aborted) {
        setFileError(
          error instanceof Error
            ? error.message
            : "This image could not be read.",
        );
      }
      return false;
    } finally {
      if (pendingImage.current === controller) {
        pendingImage.current = undefined;
        setValidating(false);
      }
    }
  }

  async function selectFiles(files: FileList | null) {
    if (!files?.length) return false;
    if (files.length !== 1) {
      resetSelection();
      setFileError("Choose one image at a time.");
      return false;
    }
    return selectFile(files[0]);
  }

  function selectSample(sample: DetectorSample) {
    resetSelection();
    replaceImage({ ...sample, input: { kind: "sample", id: sample.id } });
  }

  function clear() {
    resetSelection();
    replaceImage();
  }

  async function start() {
    if (
      !image ||
      !canAnalyzeImage(image.input) ||
      pendingImage.current ||
      pendingRequest.current ||
      request.status === "complete"
    )
      return;

    setFileError("");
    const controller = new AbortController();
    const timeout = AbortSignal.timeout(30_000);
    pendingRequest.current = controller;
    const id = ++requestId.current;
    dispatch({ type: "start", id });
    try {
      const result = await mutateAsync({
        input: image.input,
        signal: AbortSignal.any([controller.signal, timeout]),
      });
      if (controller.signal.aborted) return;
      if (timeout.aborted) throw new AnalysisError("timeout");
      if (
        result.source.width !== image.dimensions.width ||
        result.source.height !== image.dimensions.height
      ) {
        throw new AnalysisError("failed");
      }
      dispatch({ type: "success", id, result });
    } catch (error) {
      if (controller.signal.aborted) return;
      const code = timeout.aborted
        ? "timeout"
        : error instanceof AnalysisError
          ? error.code
          : "failed";
      dispatch({ type: "failure", id, code });
    } finally {
      if (pendingRequest.current === controller)
        pendingRequest.current = undefined;
    }
  }

  return {
    image,
    validating,
    fileError,
    request,
    selectFiles,
    selectSample,
    clear,
    canAnalyze: !!image && canAnalyzeImage(image.input),
    start,
    cancelAnalysis,
  };
}

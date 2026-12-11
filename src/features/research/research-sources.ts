export const researchSources = {
  exploration: {
    title: "Notebook 01 · Dataset exploration",
    artifact:
      "01-dataset-exploration.ipynb, archive inspection, source pairing and manifest verification",
  },
  publisher: {
    title: "DeepFakeFace publisher documentation",
    artifact: "OpenRL-Lab · origin of the generated categories",
    href: "https://github.com/OpenRL-Lab/DeepFakeFace",
  },
  historicalIntegrity: {
    title: "Notebook 02 · Exploratory metadata audit",
    artifact:
      "02-data-preprocessing.ipynb, saved hash counts, candidate plots and grouping checks",
  },
  recovery: {
    title: "Notebook 02 · Metadata recovery",
    artifact:
      "02-metadata-recovery.ipynb, all-real candidate review and group split protocol",
  },
  crops: {
    title: "Notebook 03 · Full face preprocessing",
    artifact:
      "03_face_preprocessing_full.ipynb, detector configuration, crop function and finalization",
  },
  manifest: {
    title: "Finalized dataset audit",
    artifact:
      "full_processing_log.csv, prepared_balanced_manifest.csv, dataset_distribution.csv, dataset_complete.json and shard_inventory.csv",
  },
  factory: {
    title: "Model factory and transforms",
    artifact:
      "dff_training_benchmark.py, make_transform, build_model and configure_stage",
  },
  trainer: {
    title: "Shared training pipeline",
    artifact:
      "dff_training_pipeline.py, loaders, epoch loop, checkpointing and Stage 2 launcher",
  },
  runs: {
    title: "Notebooks 06–08 · Completed training runs",
    artifact:
      "Per-run validation_comparison.csv, run_contract.json and per-stage config.json / summary.json",
  },
  evaluation: {
    title: "Notebook 09 · Locked evaluation",
    artifact:
      "09_model_evaluation.ipynb, dff_model_evaluation.py, Phase A/B evaluation_config.json, E5_validation_reproduction.csv and deployment_config.json",
  },
  analysis: {
    title: "Six-experiment analysis",
    artifact:
      "experiment-results-analysis.md, experimental setup, selection and limitations",
  },
} as const satisfies Record<
  string,
  { title: string; artifact: string; href?: string }
>;

export type ResearchSourceId = keyof typeof researchSources;

"""Extract the public report data from the completed runs and Notebook 09."""

import argparse
import base64
import csv
import hashlib
import json
import math
import struct
from collections import Counter
from pathlib import Path


METRICS = ("roc_auc", "accuracy", "precision", "recall", "f1", "loss")
RANKING = ("roc_auc", "average_precision", "cross_entropy", "brier_score", "ece")
CLASSIFICATION = ("accuracy", "precision", "recall", "f1", "specificity", "false_positive_rate")
COUNTS = ("tn", "fp", "fn", "tp")
POLICIES = ("default", "validation_f1")


def read_csv(path):
    with path.open(newline="", encoding="utf-8") as source:
        return list(csv.DictReader(source))


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def close(left, right, tolerance=1e-12):
    assert math.isclose(left, right, rel_tol=0, abs_tol=tolerance), (left, right)


def values(row, keys, prefix=""):
    return {key: float(row[prefix + key]) for key in keys}


def epoch_row(row):
    return {
        "epoch": int(row["epoch"]),
        "train": values(row, METRICS, "train_") if row["train_loss"] else None,
        "val": values(row, METRICS, "val_"),
    }


def check_histories(original, combined):
    for row, copy in zip(original, combined, strict=True):
        assert row["epoch"] == copy["epoch"]
        for series in ("train", "val"):
            if row[series] is None:
                assert copy[series] is None
            else:
                for metric in METRICS:
                    close(row[series][metric], copy[series][metric])


def extract_training(result, config):
    training = {"stage1": {}, "stage2": {}}
    original = {
        row["experiment"]: row
        for row in read_csv(result / "model-evaluation/phase_a/all_six_validation.csv")
    }
    runs = (
        ("resnet", "resnet50", "resnet50_e1_e2", ("E1", "E2")),
        ("efficientNet", "effnetb0", "efficientnet_b0_e3_e4", ("E3", "E4")),
        ("deit", "deit-tiny", "deit_tiny_e5_e6", ("E5", "E6")),
    )
    for architecture, directory, run_name, experiments in runs:
        run = result / directory / "results" / run_name
        stage1 = run / "stage1"
        parent = read_json(stage1 / "summary.json")
        history = [epoch_row(row) for row in read_csv(stage1 / "metrics.csv")]
        assert parent["complete"] and parent["best_epoch"] == 2
        training["stage1"][architecture] = {"bestEpoch": parent["best_epoch"], "rows": history}
        baseline = history[parent["best_epoch"] - 1]["val"]
        comparison = read_csv(run / "validation_comparison.csv")
        combined = read_csv(run / "combined_metrics.csv")
        check_histories(history, [epoch_row(row) for row in combined if row["stage"] == "1"])
        for experiment, rate, reported in zip(experiments, ("1e-4", "3e-5"), comparison[1:], strict=True):
            stage2 = run / "stage2" / f"lr_{rate}"
            summary = read_json(stage2 / "summary.json")
            settings = read_json(stage2 / "config.json")
            rows = [epoch_row(row) for row in read_csv(stage2 / "metrics.csv")]
            check_histories(rows, [epoch_row(row) for row in combined if row["experiment"] == experiment])
            assert settings["backbone_lr"] == float(rate) == float(reported["backbone_lr"])
            assert summary["parent_stage1_sha256"] == parent["best_sha256"]
            assert summary["complete"] and not summary["early_stopped"]
            check_histories(rows[:1], [{"epoch": 0, "train": None, "val": baseline}])
            best = max(rows, key=lambda row: row["val"]["roc_auc"])
            assert best["epoch"] == summary["best_epoch"] == int(reported["best_epoch"])
            for metric in METRICS:
                close(best["val"][metric], float(reported[f"val_{metric}"]))
                close(best["val"][metric], float(original[experiment][f"val_{metric}"]))
            if experiment in config["selected_checkpoints"]:
                frozen = config["selected_checkpoints"][experiment]
                assert frozen["checkpoint_sha256"] == summary["best_sha256"]
                assert frozen["best_epoch"] == best["epoch"]
            training["stage2"][experiment] = rows
    return training


def packed_curve(directory, experiment, positives, negatives, auc, ap):
    """ROC and reversed PR share the same operating points, including endpoints."""
    roc = read_csv(directory / f"{experiment}_roc.csv")
    pr = read_csv(directory / f"{experiment}_pr.csv")
    result = bytearray()
    previous_fp = previous_tp = 0
    roc_area = average_precision = 0
    for roc_row, pr_row in zip(roc, reversed(pr), strict=True):
        fpr, tpr = float(roc_row["fpr"]), float(roc_row["tpr"])
        fp, tp = round(fpr * negatives), round(tpr * positives)
        precision = tp / (fp + tp) if fp + tp else 1
        close(fpr, fp / negatives)
        close(tpr, tp / positives)
        close(float(pr_row["recall"]), tpr)
        close(float(pr_row["precision"]), precision)
        roc_area += (fp - previous_fp) * (tp + previous_tp) / (2 * positives * negatives)
        average_precision += (tp - previous_tp) * precision / positives
        for delta in (fp - previous_fp, tp - previous_tp):
            assert delta >= 0
            while delta >= 128:
                result.append((delta & 127) | 128)
                delta >>= 7
            result.append(delta)
        previous_fp, previous_tp = fp, tp
    close(roc_area, auc)
    close(average_precision, ap)
    return base64.b64encode(result).decode("ascii")


def score32(text):
    return struct.unpack("<f", struct.pack("<f", float(text)))[0]


def extract_split(directory, split, config, comparison):
    metrics = read_csv(directory / f"{split}_metrics.csv")
    categories = read_csv(directory / f"{split}_category_metrics.csv")
    bins = read_csv(directory / f"{split}_calibration_bins.csv")
    models, curves, shared_errors = {}, {}, None
    for experiment in config["selected_checkpoints"]:
        predictions = read_csv(directory / f"{experiment}_predictions.csv")
        assert len({row["image_id"] for row in predictions}) == len(predictions)
        errors = {
            (row["image_id"], row["category"])
            for row in predictions if row["prediction_default"] != row["label"]
        }
        shared_errors = errors if shared_errors is None else shared_errors & errors
        model = {"operating": {}, "bins": [], "extremeFakeScores": {}}
        for policy in POLICIES:
            row, = (row for row in metrics if row["experiment"] == experiment and row["policy"] == policy)
            saved = comparison[split, experiment, policy]
            for key in (*RANKING, *COUNTS, *CLASSIFICATION, "threshold", "samples"):
                close(float(row[key]), float(saved[key]))
            threshold = config["default_threshold"] if policy == "default" else config["validation_f1_thresholds"][experiment]
            assert float(row["threshold"]) == threshold
            counts = Counter((item["label"], item[f"prediction_{policy}"]) for item in predictions)
            for item in predictions:
                assert int(item[f"prediction_{policy}"]) == int(score32(item["fake_score"]) >= threshold)
            matrix = {key: int(row[key]) for key in COUNTS}
            assert list(matrix.values()) == [counts[pair] for pair in (("0", "0"), ("0", "1"), ("1", "0"), ("1", "1"))]
            assert sum(matrix.values()) == len(predictions) == int(row["samples"])
            breakdown = {}
            for item in categories:
                if item["experiment"] != experiment or item["policy"] != policy:
                    continue
                category = item["category_key"]
                subset = [p for p in predictions if p["category"] == category]
                correct = sum(p["label"] == p[f"prediction_{policy}"] for p in subset)
                assert correct == int(item["correct"]) and len(subset) == int(item["samples"])
                close(correct / len(subset), float(item["value"]))
                breakdown[category] = {"correct": correct, "samples": len(subset)}
            model["operating"][policy] = {
                "matrix": matrix, "metrics": values(row, CLASSIFICATION), "categories": breakdown,
            }
            ranking = values(row, RANKING)
            assert model.get("ranking", ranking) == ranking
            model["ranking"] = ranking
        for row in bins:
            if row["experiment"] == experiment:
                model["bins"].append({
                    "lower": float(row["lower"]), "upper": float(row["upper"]), "count": int(row["count"]),
                    "mean": float(row["mean_fake_score"]) if row["count"] != "0" else None,
                    "observed": float(row["observed_fake_rate"]) if row["count"] != "0" else None,
                })
        assert len(model["bins"]) == config["ece_bins"]
        assert sum(row["count"] for row in model["bins"]) == len(predictions)
        error_rows = read_csv(directory / f"{experiment}_errors.csv")
        for kind in ("FP", "FN"):
            item = next(row for row in error_rows if row["error_type"] == kind)
            scores = [float(p["fake_score"]) for p in predictions if p["prediction_default"] != p["label"] and p["label"] == item["label"]]
            extreme = max(scores) if kind == "FP" else min(scores)
            assert extreme == float(item["fake_score"])
            model["extremeFakeScores"][kind] = extreme
        matrix = model["operating"]["default"]["matrix"]
        curves[experiment] = packed_curve(
            directory, experiment, matrix["fn"] + matrix["tp"], matrix["tn"] + matrix["fp"],
            ranking["roc_auc"], ranking["average_precision"],
        )
        models[experiment] = model
    return {"models": models, "sharedErrors": dict(sorted(Counter(category for _, category in shared_errors).items()))}, curves


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("research", type=Path, help="Root of the read-only research repository")
    parser.add_argument("--check", action="store_true", help="Verify generated files without writing")
    args = parser.parse_args()
    result = args.research / "result"
    evaluation = result / "model-evaluation"
    phase_a = evaluation / "phase_a"
    phase_b = evaluation / "phase_b"
    frozen = (phase_a / "evaluation_config.json").read_bytes()
    assert frozen == (phase_b / "evaluation_config.json").read_bytes()
    config = json.loads(frozen)
    deployment = read_json(phase_b / "deployment/deployment_config.json")
    for key in ("experiment", "threshold"):
        assert deployment[key] == config["deployment"][key]
    comparison = {
        (row["split"], row["experiment"], row["policy"]): row
        for row in read_csv(phase_b / "validation_vs_test.csv")
    }
    data = {
        "training": extract_training(result, config),
        "evaluation": {},
        "lock": {
            "sha256": hashlib.sha256(frozen).hexdigest(),
            "defaultThreshold": config["default_threshold"],
            "deployment": config["deployment"],
            "validationF1Thresholds": config["validation_f1_thresholds"],
            "calibrationBins": config["ece_bins"],
        },
    }
    outputs = {"evaluation.json": data}
    for split, directory in (("val", phase_a), ("test", phase_b)):
        data["evaluation"][split], outputs[f"curves-{split}.json"] = extract_split(directory, split, config, comparison)
    destination = Path(__file__).resolve().parents[1] / "src/features/research/evaluation"
    destination.mkdir(parents=True, exist_ok=True)
    for name, content in outputs.items():
        path = destination / name
        encoded = json.dumps(content, indent=2, allow_nan=False) + "\n"
        if args.check:
            assert read_json(path) == content, f"Out of date: {name}"
        else:
            path.write_text(encoded, encoding="utf-8")
    print("Verified training histories, frozen policies, prediction counts and every ROC/PR coordinate.")


if __name__ == "__main__":
    main()

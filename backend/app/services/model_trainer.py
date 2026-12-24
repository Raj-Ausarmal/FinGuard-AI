"""Experimental supervised AML baseline using preprocessed IBM AML JSONL.

From backend/: pip install -e '.[ml]'
Run: python -m app.services.model_trainer INPUT.jsonl MODEL.joblib
The scores are uncalibrated and the random holdout is not a temporal split.
"""

import argparse
import json
import math
import random
from pathlib import Path

import joblib
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


def prepare_features(features):
    """Apply the same amount transform during training and prediction."""
    result = features.copy()
    for key in ("amount_paid", "amount_received"):
        if key in result:
            result[key] = math.log1p(result[key])
    return result


def read_partition(dataset_path, *, test=False, test_fraction=0.2, seed=42):
    """Stream a repeatable, disjoint random partition of the same JSONL file."""
    rng = random.Random(seed)
    with Path(dataset_path).open(encoding="utf-8") as file:
        for line in file:
            if (rng.random() < test_fraction) == test:
                yield json.loads(line)


def score_features(model, features):
    """Return uncalibrated positive-class scores for raw feature dictionaries."""
    return model.predict_proba([prepare_features(row) for row in features])[:, 1]


def train_model(dataset_path, model_path, *, negative_rate=0.02,
                test_fraction=0.2, seed=42, batch_size=10000):
    """Fit on sampled training rows and evaluate on all held-out rows."""
    if not 0 < negative_rate <= 1 or not 0 < test_fraction < 1:
        raise ValueError("Invalid sampling rates")
    if batch_size < 1:
        raise ValueError("batch_size must be positive")
    dataset_path, model_path = Path(dataset_path), Path(model_path)
    if dataset_path.resolve() == model_path.resolve():
        raise ValueError("Model output must not overwrite the input dataset")

    print("Preparing training dataset...", flush=True)
    features, labels = [], []
    sampler = random.Random(seed + 1)
    for record in read_partition(dataset_path, test_fraction=test_fraction, seed=seed):
        label = record["label"]
        if label not in (0, 1):
            raise ValueError("Expected a binary laundering label")
        # Keep every positive TRAINING row, and sample only training negatives.
        if label == 1 or sampler.random() < negative_rate:
            features.append(prepare_features(record["features"]))
            labels.append(label)
    if set(labels) != {0, 1}:
        raise ValueError("Training requires both classes; check data and negative_rate")

    training_counts = {"training_transactions": len(labels),
                       "training_laundering_transactions": sum(labels)}
    print(f"Training on {len(labels):,} transactions...", flush=True)
    model = make_pipeline(
        DictVectorizer(sparse=True),
        StandardScaler(with_mean=False),
        LogisticRegression(class_weight="balanced", solver="liblinear",
                           max_iter=1000, random_state=seed),
    )
    model.fit(features, labels)
    del features, labels

    print("Evaluating held-out transactions at their original class distribution...",
          flush=True)
    actual, scores, batch = [], [], []
    for record in read_partition(dataset_path, test=True,
                                 test_fraction=test_fraction, seed=seed):
        label = record["label"]
        if label not in (0, 1):
            raise ValueError("Expected a binary laundering label")
        actual.append(label)
        batch.append(record["features"])
        if len(batch) >= batch_size:
            scores.extend(score_features(model, batch).tolist())
            batch.clear()
    if batch:
        scores.extend(score_features(model, batch).tolist())
    if set(actual) != {0, 1}:
        raise ValueError("Held-out evaluation requires both classes")

    predictions = [int(score >= 0.5) for score in scores]
    results = {
        **training_counts,
        "test_transactions": len(actual),
        "laundering_transactions": sum(actual),
        "positive_prevalence": sum(actual) / len(actual),
        "precision": float(precision_score(actual, predictions, zero_division=0)),
        "recall": float(recall_score(actual, predictions, zero_division=0)),
        "f1_score": float(f1_score(actual, predictions, zero_division=0)),
        "average_precision": float(average_precision_score(actual, scores)),
        "confusion_matrix": confusion_matrix(actual, predictions, labels=[0, 1]).tolist(),
        "decision_threshold": 0.5,
        "negative_sample_rate": negative_rate,
        "test_fraction": test_fraction,
        "seed": seed,
    }

    model_path.parent.mkdir(parents=True, exist_ok=True)
    # Load only trusted local joblib artifacts. For inference use score_features.
    joblib.dump(model, model_path)
    print(json.dumps(results, indent=2), flush=True)
    print(f"Model saved to: {model_path}", flush=True)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset_path", type=Path)
    parser.add_argument("model_path", type=Path)
    parser.add_argument("--negative-rate", type=float, default=0.02)
    args = parser.parse_args()
    train_model(args.dataset_path, args.model_path, negative_rate=args.negative_rate)


if __name__ == "__main__":
    main()

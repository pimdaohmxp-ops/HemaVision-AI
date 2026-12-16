from collections import Counter


def aggregate_results(cells, class_names):

    names = (
        list(class_names.values())
        if isinstance(class_names, dict)
        else list(class_names)
    )

    predicted_counts = Counter(
        cell["class_name"] for cell in cells
    )

    accepted = [
        cell for cell in cells
        if not cell["needs_review"]
    ]

    accepted_counts = Counter(
        cell["class_name"] for cell in accepted
    )

    total = len(cells)
    review_count = total - len(accepted)

    mean_confidence = (
        sum(
            cell["classification_confidence"]
            for cell in cells
        ) / total
        if total else None
    )

    distribution = []

    for name in names:

        count = predicted_counts.get(name, 0)

        distribution.append({
            "class_name": name,
            "predicted_count": count,
            "accepted_count": accepted_counts.get(name, 0),
            "percentage": (
                round(count / total * 100, 2)
                if total else 0.0
            )
        })

    return {
        "total_cells": total,
        "accepted_cells": len(accepted),
        "review_cells": review_count,
        "mean_classification_confidence": mean_confidence,
        "class_distribution": distribution
    }

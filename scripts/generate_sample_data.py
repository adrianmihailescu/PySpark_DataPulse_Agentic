"""Print the path to the checked-in sample transactions."""

from pathlib import Path


if __name__ == "__main__":
    sample_path = Path(__file__).resolve().parents[1] / "data" / "samples" / "transactions.csv"
    print(sample_path)

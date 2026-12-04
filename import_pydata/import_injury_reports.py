import os
import nflreadpy as nfl
import pandas as pd

# Pull only the current season for weekly updates.
# For a one-time historical backfill (2009+), use: seasons = list(range(2009, 2027))
seasons = list(range(2010, 2026))
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data_files")
FILENAME = os.path.join(DATA_DIR, "player_injuries.csv")

def main():
    print(f"Fetching NFL injury reports for {seasons} using nflreadpy...")
    df = nfl.load_injuries(seasons).to_pandas()

    # If the CSV already exists, replace only the seasons we just fetched
    if os.path.exists(FILENAME):
        existing = pd.read_csv(FILENAME)
        if "season" in existing.columns:
            existing = existing[~existing["season"].isin(seasons)]
            df = pd.concat([existing, df], ignore_index=True)

    df.to_csv(FILENAME, index=False)
    print(f"Success! Saved {len(df)} injury report rows to '{FILENAME}'.")

if __name__ == "__main__":
    main()

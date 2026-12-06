import os
import nflreadpy as nfl
import pandas as pd

# Pull only the current season for weekly updates.
# For a one-time historical backfill (2009+), use: seasons = list(range(2009, 2027))
season = 2026
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data_files")
FILENAME = os.path.join(DATA_DIR, "player_injuries.csv")

def main():
    print(f"Fetching NFL injury reports for {season} using nflreadpy...")
    df = nfl.load_injuries(season).to_pandas()

    # If the CSV already exists, replace only the seasons we just fetched
    if os.path.exists(FILENAME):
        existing = pd.read_csv(FILENAME)
        if "season" in existing.columns:
            existing = existing[~existing["season"].isin([season] if isinstance(season, int) else season)]
            df = pd.concat([existing, df], ignore_index=True)

    df.to_csv(FILENAME, index=False)
    print(f"Success! Saved {len(df)} injury report rows to '{FILENAME}'.")

if __name__ == "__main__":
    main()
"""Fetches the 2026 NFL season schedule using nflreadpy into nfl_schedule_2026.csv."""
import os
import nflreadpy as nfl

SEASONS = [2026]
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data_files")
FILENAME = os.path.join(DATA_DIR, "nfl_schedule_2026.csv")

def main():
    print(f"Fetching NFL schedule for {SEASONS} using nflreadpy...")
    df = nfl.load_schedules(SEASONS).to_pandas()
    df.to_csv(FILENAME, index=False)
    print(f"Success! Saved {len(df)} games to '{FILENAME}'.")

if __name__ == "__main__":
    main()

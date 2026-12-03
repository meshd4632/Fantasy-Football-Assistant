"""Fetches the 2026 NFL season schedule using nflreadpy into nfl_schedule_2026.csv."""
import nflreadpy as nfl

SEASONS = [2026]
FILENAME = "nfl_schedule_2026.csv"

def main():
    print(f"Fetching NFL schedule for {SEASONS} using nflreadpy...")
    df = nfl.load_schedules(SEASONS).to_pandas()
    df.to_csv(FILENAME, index=False)
    print(f"Success! Saved {len(df)} games to '{FILENAME}'.")

if __name__ == "__main__":
    main()

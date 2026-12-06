"""Runs all import_*.py scripts in parallel, then rebuilds app/data.js."""
import os
import subprocess
import sys

SCRIPTS = [
    "import_pydata/import_injury_reports.py",
    "import_pydata/import_player_season_stats.py",
    "import_pydata/import_player_weekly_stats.py",
    "import_pydata/import_players.py",
    "import_pydata/import_schedule.py",
    "import_pydata/import_team_season_stats.py",
    "import_pydata/import_team_weekly_stats.py"
]

def main():
    print("Starting all imports in parallel...")
    procs = [
        (name, subprocess.Popen([sys.executable, os.path.join(SCRIPTS_DIR, name)], cwd=ROOT))
        for name in SCRIPTS
        if os.path.exists(os.path.join(SCRIPTS_DIR, name))
    ]
    failed = []
    for name, p in procs:
        rc = p.wait()
        if rc != 0:
            failed.append((name, rc))

    if failed:
        print("Some imports failed:", failed)
        sys.exit(1)

    print("Rebuilding app/data.js...")
    subprocess.check_call([sys.executable, os.path.join(ROOT, "app", "build.py")], cwd=ROOT)
    print("All data updated!")

if __name__ == "__main__":
    main()

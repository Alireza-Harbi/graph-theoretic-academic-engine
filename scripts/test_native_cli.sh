#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
bash scripts/build_native.sh
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp tests/fixtures/paths.csv "$work/data.csv"
exe="$PWD/build/academic"
(
  cd "$work"
  "$exe" | grep -F 'DSATUR slots 2 (optimal)'
  "$exe" data.csv CHEM-101 ART-101 | grep -F 'CHEM-101 -> CS-101 -> ART-101'
  "$exe" data.csv CHEM-101 CS-101 | grep -F 'Path (1 edge)  CHEM-101 -> CS-101'
  "$exe" data.csv CHEM-101 MATH-102 | grep -F 'No conflict path'
  "$exe" data.csv EE-201 EE-201 | grep -F "Same course"
  if "$exe" data.csv CHEM-101 UNKNOWN 2> error.txt; then exit 1; fi
  grep -F 'Unknown course' error.txt
  test "$("$exe" data.csv --where 'CS-101 AND NOT ART-101')" = 1001
  test "$("$exe" data.csv --where '(ART-101 OR CHEM-101) AND CS-101')" = "$(printf '1001\n1002')"
  if "$exe" data.csv --where 'CS-101 OR UNKNOWN' 2> error.txt; then exit 1; fi
  if "$exe" data.csv --where '(CS-101 OR ART-101' 2> error.txt; then exit 1; fi
  printf 'invalid,row\n' > invalid.csv
  if "$exe" invalid.csv 2> error.txt; then exit 1; fi
  grep -F 'Invalid CSV row 1' error.txt
)
cmp tests/fixtures/paths.csv "$work/data.csv"

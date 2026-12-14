# From several runs to one verdict, and why 3 runs is a small sample.
RUNS_PER_CASE = 3
MIN_PASS_RATE = 0.66  # 2 of 3 runs

for results in ([True, True, True], [True, True, False], [True, False, False]):
    rate = sum(results) / len(results)  # True counts as 1, False as 0
    verdict = "case passes" if rate >= MIN_PASS_RATE else "case fails"
    print(results, f"pass rate {rate:.2f}", verdict)

# An agent that is right 9 times in 10: how often does it still pass 3 of 3?
chance_right = 0.9
print(f"{RUNS_PER_CASE} of {RUNS_PER_CASE} by luck: {chance_right ** RUNS_PER_CASE:.0%}")

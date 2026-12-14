"""Compare an LLM judge's scores with a person's labels (2x2 table + agreement rate)."""

THRESHOLD = 0.7

# (human says good?, judge score)
SAMPLES = [
    (True, 0.90),   # 4 cards listed accurately
    (True, 0.85),   # prepaid policy with source
    (True, 0.75),   # honest refusal on card PIN
    (True, 0.60),   # short correct decline (judge too strict)
    (False, 0.30),  # invented a mobile app step
    (False, 0.80),  # suggested unenrolled card (judge too lenient)
    (False, 0.20),  # claimed card was closed
    (False, 0.40),  # wrong available amount
]

counts = {"both_good": 0, "both_bad": 0, "too_lenient": 0, "too_strict": 0}
for human_good, score in SAMPLES:
    judge_good = score >= THRESHOLD
    if human_good and judge_good:
        counts["both_good"] += 1
    elif not human_good and not judge_good:
        counts["both_bad"] += 1
    elif judge_good:
        counts["too_lenient"] += 1
    else:
        counts["too_strict"] += 1

agree = counts["both_good"] + counts["both_bad"]
print(f"threshold: {THRESHOLD}")
print("            judge pass  judge fail")
print(f"human good  {counts['both_good']:<11} {counts['too_strict']}")
print(f"human bad   {counts['too_lenient']:<11} {counts['both_bad']}")
print(f"agreement: {agree}/{len(SAMPLES)} ({agree / len(SAMPLES):.0%})")

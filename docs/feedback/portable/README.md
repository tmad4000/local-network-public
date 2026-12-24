# Acceptance examples

Use [Examples.md](Examples.md) to review behavior or [examples.json](examples.json) to build tests. These scenarios are fictional. The include and exclude columns describe outcomes that should and should not occur.

Run `python3 check_examples.py` from this folder to check structure, distinct expectations and some accidental identifiers. A passing result does not test a running app or prove anonymization.

## Adding examples independently

Use a separate file per contributor so two people can add examples without editing the same rows. Reserve a unique prefix, for example `JF-N1` for a new contributor. Do not reuse a case ID when another person offers a different correction. Retain both cases and document the disagreement separately. No second contributor’s opinions are assumed here.

A new file can start with the following fictional structure.

```json
[
  {
    "id": "JF-N1",
    "area": "network",
    "scenario": "A person is listed in an event program",
    "include": "Label the listing with the program source.",
    "exclude": "Assert attendance without an attendance record."
  }
]
```

That example shows the format only. Run `python3 check_examples.py --examples new-examples.json` to validate another file. Keep real quotes, source identifiers, personal communications, local paths and actual contact data outside portable examples. Perform human privacy review before sharing. Reject examples that identify someone through a rare combination of details.

## How to test a build

1. Create the stated situation using fictional records, preserving relevant ambiguity and conflicting evidence.
2. Exercise the interaction in both the standard and experimental layouts when applicable.
3. Verify the positive outcome and actively check for the unwanted one. Record the case ID, build revision, device, result and reproduction steps in your test report.
4. Mark unavailable evidence or an unsupported feature as untested. Avoid inferring a pass from the existence of a control.

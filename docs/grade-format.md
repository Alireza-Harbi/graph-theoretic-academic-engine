# Canonical Grade Format

The CSV `Grade` field stores one overall course grade. It does not store separate
midterm and final grades.

## Accepted values

- One complete decimal number from `0` through `20`, inclusive.
- Leading and trailing whitespace is ignored.
- Values are normalized with `String(numericGrade)`, so `20.0` becomes `20`
  and `18.50` becomes `18.5` when a mutation is saved.

The accepted decimal grammar is equivalent to:

```text
^(20(\.0+)?|([0-9]|1[0-9])(\.[0-9]+)?)$
```

Examples: `0`, `9.75`, `18.5`, `20`, and `20.0`.

## Rejected values

- Values below `0` or above `20`
- Partial numeric values such as `18abc`
- Empty and non-numeric values
- Scientific notation such as `1e1`
- Slash-delimited values such as `10/15`, `/17`, `10/`, or `10/15/20`

If the application later needs separate exam components, they must be represented
by separate columns such as `MidtermGrade` and `FinalGrade` rather than being
encoded inside `Grade`.

TypeScript and C++ validate against the shared cases in
`tests/fixtures/grade-cases.tsv`.

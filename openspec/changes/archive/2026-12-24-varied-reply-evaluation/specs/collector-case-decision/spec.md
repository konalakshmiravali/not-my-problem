# Spec Delta

## ADDED Requirements

### Requirement: Published questions
The collector's published requirements SHALL give one fixed question for each of four facts: the same account number, a payment that was not reversed, the full amount, and the date the payment cleared. The questions SHALL have no effect on any decision.

#### Scenario: Reading the questions
- **WHEN** anyone reads the published requirements
- **THEN** exactly those four requirements carry a question, and each question is different

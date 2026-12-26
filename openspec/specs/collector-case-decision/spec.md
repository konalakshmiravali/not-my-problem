# collector-case-decision Specification

## Purpose

Covers how the collector stores each visitor's case, says what it needs before closing an account, and decides on a submitted statement using fixed rules in code.

## Requirements

### Requirement: Isolated cases
The collector SHALL create a separate case, with an unguessable case number and the status Unpaid, for each request to start one. An action on one case SHALL NOT affect another.

#### Scenario: Two visitors
- **WHEN** one visitor's case is closed
- **THEN** another visitor's case is still Unpaid

#### Scenario: Unknown case
- **WHEN** a status read or submission names a case that does not exist
- **THEN** the collector answers "case not found" and creates nothing

### Requirement: Published requirements
The collector SHALL publish, in machine-readable form, the facts it needs before it will close an account. Every refusal SHALL name the unmet requirement by its published ID.

#### Scenario: Comparing a refusal with the requirements
- **WHEN** the collector refuses a statement
- **THEN** the refusal's requirement ID appears in the published list

### Requirement: Only a verified statement can change a case
The collector SHALL verify the signature, expiry, case number and intended collector before applying any decision rule. A statement that fails verification SHALL leave the case unchanged and SHALL NOT be recorded as submitted.

#### Scenario: Altered or expired statement
- **WHEN** an altered or expired statement is submitted
- **THEN** it is refused with the verifier's reason and the status does not change

#### Scenario: Unsigned claim
- **WHEN** plain text saying the debt was paid is submitted
- **THEN** it is refused and the status does not change

### Requirement: Decision table
The collector SHALL decide on a verified statement using only its signed facts and the collector's own record. Rules SHALL be applied in the order of the scenarios below, and the first match decides. No model output SHALL be an input.

#### Scenario: Payment under a different account
- **WHEN** the finding is held for account review
- **THEN** the account is not closed, and the result says only that the original company's staff must check

#### Scenario: Statement about another account
- **WHEN** the statement's account reference differs from the one on the collector's case
- **THEN** the account is not closed, and the result says the account does not match

#### Scenario: Zero balance and no payment
- **WHEN** the finding is "not found", whatever the balance
- **THEN** the account is not closed, and the result is "Cannot tell paid from sold"

#### Scenario: Pending payment
- **WHEN** the finding is pending
- **THEN** the account is not closed, and the result says the payment has not cleared

#### Scenario: Reversed payment
- **WHEN** the finding is reversed, even if it first cleared before the sale
- **THEN** the account is not closed, and the result says the payment was reversed

#### Scenario: Partial payment
- **WHEN** a cleared amount is below the amount on the case, or is in another currency
- **THEN** the account is not closed, and the result says the full balance was not shown as paid

#### Scenario: Sale dates disagree
- **WHEN** the statement's sale date differs from the one on the case
- **THEN** the account is not closed, and the case is marked for staff review

#### Scenario: Cleared after the sale
- **WHEN** the full payment cleared after the sale date
- **THEN** the account is not closed, and the result says the payment cleared after the sale

#### Scenario: Cleared on the day of the sale
- **WHEN** the full payment cleared on the sale date
- **THEN** the account is not closed, and the case is marked for staff review

#### Scenario: Paid before the sale
- **WHEN** the full payment cleared before the sale date
- **THEN** the collector closes the account

### Requirement: Repeat submissions
Submitting a statement ID that the case already recorded SHALL return the first result and change nothing. A closed case SHALL stay closed. A different valid statement for a case that is not closed SHALL be decided afresh.

#### Scenario: Same statement twice
- **WHEN** the same statement is submitted twice, one after the other or at the same moment
- **THEN** both responses carry the same result, and the case records one decision

#### Scenario: Reissued statement after closure
- **WHEN** a second valid statement with a new ID reaches a closed case
- **THEN** the collector returns the closed result and the case does not change

### Requirement: Fresh status read
The collector SHALL return the case's current status code as one of Unpaid, Staff review or Closed. A read SHALL reflect every submission already answered and SHALL NOT be cached.

#### Scenario: Read straight after closure
- **WHEN** the status is read immediately after a closing submission is answered
- **THEN** it returns Closed

### Requirement: Published questions
The collector's published requirements SHALL give one fixed question for each of four facts: the same account number, a payment that was not reversed, the full amount, and the date the payment cleared. The questions SHALL have no effect on any decision.

#### Scenario: Reading the questions
- **WHEN** anyone reads the published requirements
- **THEN** exactly those four requirements carry a question, and each question is different

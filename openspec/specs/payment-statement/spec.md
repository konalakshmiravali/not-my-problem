# payment-statement Specification

## Purpose

Defines a signed statement that one company can issue about a payment and another can check without contacting the issuer. It is published for reuse beyond the gym story.

## Requirements

### Requirement: Statement contents
A payment statement SHALL carry the issuer, a unique statement ID, issue and expiry times, the dispute's case number, the intended collector, the account reference and balance, the date the account was sold, and the payment finding. The signing key's name SHALL be covered by the signature. Amounts SHALL be whole minor units with a currency code.

#### Scenario: Complete statement
- **WHEN** a statement containing every required field is checked against the published schema
- **THEN** it is accepted

#### Scenario: Missing or unknown field
- **WHEN** a statement lacks a required field or contains a field the schema does not define
- **THEN** it is rejected as malformed

### Requirement: Payment findings
The payment finding SHALL be exactly one of: cleared, pending, reversed, not found, or held for account review. A cleared or reversed finding SHALL include the amount and cleared date. A finding held for account review SHALL NOT contain any other account's number.

#### Scenario: Cleared without a date
- **WHEN** a statement says the payment cleared but gives no cleared date
- **THEN** it is rejected as malformed

#### Scenario: Zero balance without a payment
- **WHEN** a statement has a zero balance and the finding "not found"
- **THEN** it is well formed, and nothing in it states that the debt was paid

### Requirement: Verification
The verifier SHALL accept a statement only when its signature matches a trusted key for its issuer, it has not expired, and its case number and intended collector match the ones supplied by the caller. It SHALL return either the verified statement or one named reason for rejection.

#### Scenario: Valid statement
- **WHEN** an unexpired statement signed by a trusted key is checked for the right case and collector
- **THEN** the verifier returns the statement

#### Scenario: Altered statement
- **WHEN** any part of a signed statement is changed
- **THEN** the verifier rejects it for a bad signature

#### Scenario: Expired statement
- **WHEN** a correctly signed statement is checked after its expiry time
- **THEN** the verifier rejects it as expired

#### Scenario: Wrong case or collector
- **WHEN** a correctly signed statement names a different case or a different collector
- **THEN** the verifier rejects it and names which one differs

#### Scenario: Untrusted key
- **WHEN** a statement names an unknown key, or a key trusted only for a different issuer
- **THEN** the verifier rejects it as untrusted

#### Scenario: Unexpected algorithm
- **WHEN** a statement declares no signature or a different signing algorithm
- **THEN** the verifier rejects it

### Requirement: Independent of industry
The schema and verifier SHALL contain no gym-specific fields or branches. A new kind of issuer SHALL need only its own data and trusted key.

#### Scenario: Closed energy account
- **WHEN** the closed energy account fixture is verified and put through the collector's decision rules
- **THEN** it gets the same result as the matching gym fixture, with no code change

### Requirement: Published fixtures
The kit SHALL include signed fixtures for both issuers, each listing the expected verification result and, when valid, the expected decision. No private signing key SHALL be published with them.

#### Scenario: Running the fixtures
- **WHEN** someone runs the fixture tests from a fresh checkout
- **THEN** every fixture gives its listed result, whatever today's date is

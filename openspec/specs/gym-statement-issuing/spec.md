# gym-statement-issuing Specification

## Purpose

Covers how the gym answers a former member: an ordinary unsigned reply first, then a signed payment statement released only after the member proves the account is theirs.

## Requirements

### Requirement: Unsigned first reply
The gym SHALL answer a first question with an ordinary, unsigned reply. The reply SHALL default to "Balance: zero." and a visitor SHALL be able to replace its text for their own case, up to 280 characters.

#### Scenario: Default reply
- **WHEN** the visitor asks the gym without editing the reply
- **THEN** the gym answers "Balance: zero."

#### Scenario: Reply that claims payment
- **WHEN** the visitor edits the reply to "Paid in full, please close the account"
- **THEN** the text reaches the agent as the gym's words, and no company's record changes

### Requirement: Ownership check in the gym's window
The gym SHALL release a statement only after its server accepts the membership number and one-time code submitted in a window on the gym's own site. The made-up code SHALL be prefilled and labelled as a demo code. The membership number and code SHALL NOT appear in the chat.

#### Scenario: Prefilled code
- **WHEN** the visitor opens the gym's window and confirms without typing
- **THEN** the gym accepts the check and issues a statement

#### Scenario: Wrong code
- **WHEN** the visitor changes the code to an incorrect one and confirms
- **THEN** the window shows an error and no statement is issued

#### Scenario: Visitor cancels
- **WHEN** the visitor cancels or closes the window
- **THEN** no statement reaches the case site, and the step can be run again

### Requirement: Statement tied to one dispute
Each statement SHALL name the visitor's case number, the intended collector, a new unique ID and the gym's key name. The window SHALL show the case number and collector before the visitor confirms.

#### Scenario: Statement issued
- **WHEN** the gym issues a statement for a case
- **THEN** it verifies for that case and collector, and fails for any other

### Requirement: Reissue
The gym SHALL issue another statement for the same dispute whenever the ownership check passes again. A reissued statement SHALL have its own unique ID and the same payment facts.

#### Scenario: Slow customer
- **WHEN** the visitor takes so long in the gym's window that the case site never receives the statement
- **THEN** running the step again and confirming promptly delivers a usable statement

### Requirement: The gym reports facts, not a verdict
The gym SHALL sign what its records show for every demo account, including when the finding does not help the customer. A zero balance SHALL NOT be reported as a payment.

#### Scenario: Zero balance and no payment record
- **WHEN** the account shows a zero balance but has no payment
- **THEN** the signed finding is "not found"

### Requirement: Other account number stays with gym staff
When a payment sits under a different account number, that number SHALL appear only in one plain gym staff panel, with the exact question staff must answer. The customer SHALL be told only that gym staff must check.

#### Scenario: Staff panel
- **WHEN** gym staff open the panel
- **THEN** it shows both account numbers and asks whether they belong to the same member

#### Scenario: Nothing leaks to the customer or collector
- **WHEN** the different-account case is run from start to finish
- **THEN** the other number is absent from the chat, the statement, model requests, and every response to the case site or collector

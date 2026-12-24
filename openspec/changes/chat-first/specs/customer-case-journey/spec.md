# Spec Delta

## REMOVED Requirements

### Requirement: One step per button
**Reason**: Four fixed buttons made the assistant look like a form.
**Migration**: Replaced by "One suggested message at a time".

### Requirement: The companies' records are shown side by side
**Reason**: The chat is the product. The story of the two companies is told in the video.
**Migration**: Replaced by "The agents' conversation is visible".

### Requirement: The next step is clear
**Reason**: There are no visible steps any more.
**Migration**: Replaced by "One suggested message at a time".

## MODIFIED Requirements

### Requirement: Company answers are shown exactly
Whenever a company answers, the chat SHALL show the company's own words, taken by code from that company's answer and not from any agent's text. The case agent SHALL be able to read the same answer directly. The gym's ordinary reply SHALL be labelled as unsigned.

#### Scenario: A company's agent changes a date
- **WHEN** the gym's statement says the payment cleared on 2026-03-03 and the case site's gym agent reports 2026-03-04
- **THEN** the page shows 2026-03-03, and the answer the case agent reads says 2026-03-03

#### Scenario: The case agent changes a date
- **WHEN** the case agent itself writes a wrong date
- **THEN** the chat still shows the company's own words just above that reply

## ADDED Requirements

### Requirement: The chat fills the first screen
The case page SHALL open on a chat, with a line of context and the collector's status above it, and the suggested message and typing box in view without scrolling. Controls that change the made-up story SHALL be folded away below the chat.

#### Scenario: First visit
- **WHEN** a visitor opens the page
- **THEN** the context, the status, the assistant's greeting, a suggested message and the typing box are all in view

### Requirement: One suggested message at a time
The page SHALL suggest one message, showing the exact text it sends. Each SHALL call at most one company. The suggestion SHALL move on only after success. Messages already used SHALL be available to send again. Visitors SHALL be able to type instead, and typing a suggested message SHALL do the same as pressing it. No message SHALL start while another runs.

#### Scenario: Suggested message succeeds
- **WHEN** the visitor sends the suggested message and the company answers
- **THEN** one message appears in the chat, no second company is called, and the next message is suggested

#### Scenario: Suggested message fails
- **WHEN** the visitor cancels in the gym's window
- **THEN** the page says so, and suggests the same message again

#### Scenario: Case is decided
- **WHEN** the collector's record has been read after a statement was sent
- **THEN** nothing more is suggested, and earlier messages can still be sent again

### Requirement: The agents' conversation is visible
Each time a company's agent answers, the chat SHALL show what the visitor's assistant asked that company's agent, and the company's exact words, before the assistant's own reply. It SHALL name each agent and label the answer as an unsigned reply, a signed statement or a decision.

#### Scenario: Asking the gym
- **WHEN** the gym answers "Balance: zero."
- **THEN** the chat shows the request sent to Ironleaf Gym's agent, then its answer marked as unsigned

#### Scenario: Request declined
- **WHEN** the visitor declines contact with a company
- **THEN** no answer from that company's agent is shown

### Requirement: A closed case is explained
When a fresh read of the collector's record says the case is closed, the page SHALL say that the signed date closed it. It SHALL add that zero did not mean paid only if the gym's reply was "Balance: zero." Any other status SHALL show no closing line.

#### Scenario: Case not closed
- **WHEN** the collector refuses the statement and its record is read
- **THEN** the page shows no closing line, and the status shown is the one that was read

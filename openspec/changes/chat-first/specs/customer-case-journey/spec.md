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

### Requirement: Three websites are shown
Above the chat, the page SHALL show the visitor's assistant between the two companies' agents, each company with a link to its website. The gym's side SHALL show where the signed statement is, and the collector's side SHALL show its record's status. A company SHALL be marked as contacted only while its agent is really being asked something, and as having answered only after it answered.

#### Scenario: Contacting the gym
- **WHEN** the visitor allows contact with the gym
- **THEN** the line to the gym lights until the gym answers, and then stays marked as answered

#### Scenario: Contact declined
- **WHEN** the visitor declines
- **THEN** no line lights

### Requirement: Company answers arrive as letters
Each time a company answers, the chat SHALL show a letter with the company's name, its agent's web address, what the visitor's assistant asked, and the company's exact words, before the assistant's own reply. The gym's ordinary reply SHALL be marked as unsigned and not proof, and a signed statement as signed. The page SHALL say that the collector checked the signature only when the collector's own result says so.

#### Scenario: Asking the gym
- **WHEN** the gym answers "Balance: zero."
- **THEN** the chat shows the request sent to the gym's agent, and its answer marked as unsigned

#### Scenario: Statement rejected
- **WHEN** the collector cannot verify the signature
- **THEN** the page does not say that the signature was checked, and the status stays Unpaid

#### Scenario: Request declined
- **WHEN** the visitor declines contact with a company
- **THEN** no letter from that company is shown

### Requirement: The company sites say they publish an agent
The gym's and the collector's own pages SHALL say what their agent can do for a visitor's assistant, and SHALL show its address and link to its published files.

#### Scenario: A judge opens the gym's site
- **WHEN** a visitor opens the gym's page
- **THEN** the agent's address is shown, and both file links open what the site publishes

### Requirement: A closed case is explained
When a fresh read of the collector's record says the case is closed, the page SHALL say that the signed date closed it. It SHALL add that zero did not mean paid only if the gym's reply was "Balance: zero." Any other status SHALL show no closing line.

#### Scenario: Case not closed
- **WHEN** the collector refuses the statement and its record is read
- **THEN** the page shows no closing line, and the status shown is the one that was read

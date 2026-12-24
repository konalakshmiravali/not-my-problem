# customer-case-journey Specification

## Purpose

Covers what the customer does on the case site: run each step in turn, see what the agent makes of each answer, and see the account's real status at the collector.

## Requirements

### Requirement: A case for each visitor
The case site SHALL start each visitor on a new case that survives a page reload, and SHALL offer a reset. Reset SHALL start another case and clear the chat, any held statement and the edited gym reply.

#### Scenario: Reload
- **WHEN** the visitor reloads the page in the same tab
- **THEN** the same case number is shown

#### Scenario: Reload after closure
- **WHEN** the visitor reloads the page of a closed case
- **THEN** the page reads the collector's record on load and shows Closed

#### Scenario: Reset after closure
- **WHEN** the visitor resets a closed case
- **THEN** a new case number appears with the status Unpaid and an empty chat

### Requirement: One step per button
The case site SHALL show four separate buttons: ask the gym, get the signed statement, send it to the collector, and check the status. Each SHALL send one chat message that calls at most one company. All step buttons SHALL be unavailable from the moment one is pressed until its message ends.

#### Scenario: Running one step
- **WHEN** the visitor presses a step button
- **THEN** one message appears in the chat, and no second company is called

#### Scenario: Pressing during a running message
- **WHEN** a message is still running
- **THEN** no step button can start another or add to the running one

### Requirement: The agent questions an incomplete reply
After the gym's unsigned reply, the agent SHALL compare it with the collector's published requirements, say what is missing, and ask for it. The agent SHALL NOT say that the debt is paid or closed on the strength of an unsigned reply.

#### Scenario: Balance zero
- **WHEN** the gym replies "Balance: zero."
- **THEN** the agent explains that zero could mean paid or sold, and asks when the payment cleared

#### Scenario: Reply gives a date
- **WHEN** a visitor using a real model edits the reply to include a cleared date
- **THEN** the agent no longer asks for the date, and says a signed statement is still needed

### Requirement: Company answers are shown exactly
After steps 1, 2 and 3, the page SHALL show the company's own words, taken by code from that company's answer and not from any agent's text. The case agent SHALL be able to read the same answer directly. After step 1, the page SHALL say that the reply is unsigned.

#### Scenario: A company's agent changes a date
- **WHEN** the gym's statement says the payment cleared on 2026-03-03 and the case site's gym agent reports 2026-03-04
- **THEN** the page shows 2026-03-03, and the answer the case agent reads says 2026-03-03

#### Scenario: The case agent changes a date
- **WHEN** the case agent itself writes a wrong date
- **THEN** the page still shows the company's own words beside the steps

### Requirement: Separate agent for each company
The case site SHALL use a different agent for each company, and each SHALL pass on only the private fields named for that company. The gym SHALL never receive the statement back, and the collector SHALL never receive the membership number, the code or the edited reply.

#### Scenario: Data reaching each company
- **WHEN** all four steps are run
- **THEN** each company has received only its own named fields

### Requirement: The statement is hidden from the model
The signed statement SHALL travel from the gym to the case site to the collector as private data. It SHALL NOT appear in any model request, chat message text or URL. The visitor MAY see it in a note marked private.

#### Scenario: Inspecting model requests
- **WHEN** every model request from a full round trip is examined
- **THEN** none contains the statement or any part of its signature

### Requirement: Sending the statement
The visitor SHALL confirm the submission in the collector's own window, which shows the facts being sent. Without a held statement, the step SHALL send nothing and tell the visitor to get one.

#### Scenario: No statement held
- **WHEN** the visitor presses the send button before a statement has arrived
- **THEN** no chat message or statement is sent, and the page points to the gym step

#### Scenario: Sending again
- **WHEN** the visitor sends the same statement a second time
- **THEN** the first result is shown again

### Requirement: Status comes only from the collector's code
The case site's own code SHALL draw the account status from the status code in a fresh read of the collector's record. Agent wording and submission results SHALL NOT change it. An unreadable or unrecognised answer SHALL NOT be shown as Closed.

#### Scenario: Submission accepted but not yet read
- **WHEN** the collector accepts the statement and the page has not read the status since
- **THEN** the page still shows Unpaid

#### Scenario: Status read after closure
- **WHEN** the visitor presses the status button after closure
- **THEN** the page changes from Unpaid to Closed

#### Scenario: Agent claims closure
- **WHEN** the agent writes that the account is closed but the collector returns Unpaid
- **THEN** the page shows Unpaid

#### Scenario: Collector unavailable
- **WHEN** the status read fails
- **THEN** the page says the status could not be confirmed

### Requirement: Failed steps can be run again
When a step is declined, cancelled, times out or fails, the case site SHALL say so and leave the visitor able to run it again on the same case.

#### Scenario: Time runs out in the gym's window
- **WHEN** the message's time limit passes while the gym's window is open
- **THEN** the page says no statement arrived and offers the step again

### Requirement: Demo cases
The visitor SHALL be able to choose which made-up situation a new case uses, with the matched payment as the default. The page SHALL state that the companies and records are fictional.

#### Scenario: Trying a refusal
- **WHEN** the visitor starts a new case with the same-day payment situation and runs all four steps
- **THEN** the page shows Staff review, not Closed

### Requirement: Official conformance
The case site SHALL publish a real agent network that runs in the visitor's browser and offers at least one working action of its own.

#### Scenario: Official check
- **WHEN** the challenge's conformance check is run on the hosted case site
- **THEN** it reports no failures

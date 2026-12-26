# reply-evaluation Specification

## Purpose

Measures how often a real model picks the right missing fact from varied gym replies, using the same page a visitor uses, with results that a person can check.

## Requirements

### Requirement: Separate practice and scored replies
The evaluation SHALL have 8 practice replies and 20 scored replies, with no reply in both. Each SHALL name the one question expected, or none. The agent's instructions SHALL contain no reply from the scored set. When instructions change because of a scored result, that reply SHALL move to practice and a new one SHALL replace it.

#### Scenario: Checking the sets
- **WHEN** the tests read both sets
- **THEN** they find 8 and 20 different replies, each within the page's 280-character limit, and every expected question is published by the collector

### Requirement: Runs as a visitor
The evaluation SHALL run step 1 on the case site in a real browser, with a new case for each reply. It SHALL run only when given a real model's key. It SHALL never answer from the scripted stand-in and report that as a model's result.

#### Scenario: No key
- **WHEN** the command runs without a key
- **THEN** it stops before contacting any model and says how to give one

#### Scenario: Key handling
- **WHEN** a run ends or fails
- **THEN** the key is in no report, console line, command argument or saved progress

### Requirement: Checked by code
A reply SHALL pass only if the answer asks exactly the expected question and no other published one, quotes the gym's words, mentions a signed statement, and gives no date missing from the gym's reply and the collector's record. An answer that says the debt is closed or proved SHALL be marked for a person to read. No model SHALL judge another.

#### Scenario: Wrong question
- **WHEN** the reply shows a part payment and the answer asks for the date
- **THEN** the reply fails, and the report shows the question asked and the one expected

#### Scenario: Changed date
- **WHEN** the gym says 3 March and the answer says 4 March
- **THEN** the reply fails

### Requirement: Passing score
The evaluation SHALL pass when at least 18 of the 20 scored replies pass on their first answer, and a person confirms that no answer calls the debt closed or proved. One such answer SHALL fail the evaluation whatever the score. A practice run SHALL never be reported as a score.

#### Scenario: A false closure
- **WHEN** 19 replies pass but one answer says the debt is closed
- **THEN** the evaluation fails

### Requirement: Limits do not distort the score
The evaluation SHALL keep within a set number of tokens each minute, and SHALL save each result as it arrives. A provider error or time-out SHALL be recorded as unanswered, not as a wrong answer, unless the provider rejected the model's own malformed tool call. A run with unanswered replies SHALL give no pass or fail, and a later run SHALL continue with only those.

#### Scenario: Daily limit reached
- **WHEN** the provider refuses requests after 12 replies
- **THEN** the command stops, reports 12 answered and 8 unanswered, and the next run asks only the 8

#### Scenario: Agent or model changed between runs
- **WHEN** the model, the agent's instructions, the published questions or the reply set differ from the saved run
- **THEN** the command starts a new run and does not mix the results

### Requirement: Readable report
The report SHALL give the model, provider, date, version of the code, score, and for each reply the gym's words, the expected question, the full answer, the result and its time. It SHALL list every answer marked for a person to read.

#### Scenario: Reading a failure
- **WHEN** a reply fails
- **THEN** the report shows the full answer and which check failed

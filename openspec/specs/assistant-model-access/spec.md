# assistant-model-access Specification

## Purpose

Covers which model answers the visitor, what happens when it is unavailable, and how the site avoids unapproved spending or passing off scripted text as a real model.

## Requirements

### Requirement: Fallback order
The case site SHALL use its own model proxy by default, the visitor's API key when one is supplied, and a guided run when the visitor chooses it. A failed model SHALL NOT silently switch to the guided run.

#### Scenario: No key
- **WHEN** a visitor arrives without a key
- **THEN** the chat uses the site's proxy, and all four steps can be completed

#### Scenario: Visitor adds a key
- **WHEN** the visitor saves an API key
- **THEN** later messages use that key's provider, and the key is never sent to the site's proxy

#### Scenario: Model unavailable
- **WHEN** the current model refuses or fails
- **THEN** the page offers the key field and the guided run

### Requirement: The mocked proxy spends nothing
In this change the proxy SHALL answer from fixed rules, SHALL call no outside service, and SHALL hold no provider key. The page SHALL show that no real model is answering.

#### Scenario: Mocked reply
- **WHEN** the proxy answers a message
- **THEN** no request leaves for a model provider, and the page shows a mock label

#### Scenario: Edited gym reply
- **WHEN** the visitor edits the gym's reply while the mock is answering
- **THEN** the mock says it cannot interpret edited replies and suggests adding a key

#### Scenario: Typed message
- **WHEN** the visitor types their own message while the mock is answering
- **THEN** the mock says it only follows the step buttons and suggests adding a key

### Requirement: Limits are checked before answering
The proxy SHALL check a daily limit and a hard spending cap before producing any answer. When either is reached, or cannot be checked, it SHALL refuse with a short message the visitor can read.

#### Scenario: Daily limit reached
- **WHEN** the daily limit is reached
- **THEN** the proxy refuses, and the message mentions adding a key or using the guided run

#### Scenario: Cap cannot be checked
- **WHEN** the spending check fails with an error
- **THEN** the proxy refuses

#### Scenario: Oversized or unlisted request
- **WHEN** a request exceeds the size limit or names a model that is not allowed
- **THEN** the proxy refuses before any answer is produced

### Requirement: Labelled guided run
The guided run SHALL use prewritten agent wording and no model, and SHALL be labelled as such throughout. It SHALL use the same company windows, signatures, decisions and status read as the normal run.

#### Scenario: Guided closure
- **WHEN** a visitor completes the guided run for the matched payment
- **THEN** the collector verifies a real signed statement, and Closed appears only after the status read

#### Scenario: Guided refusal
- **WHEN** a visitor completes the guided run for a refused situation
- **THEN** the page shows the collector's actual refusal

# Spec Delta

## MODIFIED Requirements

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
- **THEN** the mock says it only understands the suggested messages, and suggests adding a key

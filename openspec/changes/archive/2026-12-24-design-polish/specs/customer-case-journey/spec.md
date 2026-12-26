# Spec Delta

## ADDED Requirements

### Requirement: The companies' records are shown side by side
The case page SHALL show one record for each company, with that company's latest exact words, and SHALL show where the signed statement is. Story text SHALL look different from a company's real words. On narrow screens the records SHALL stack.

#### Scenario: After the gym replies
- **WHEN** step 1 succeeds
- **THEN** the gym's record shows its exact words marked as unsigned, and the collector's record is unchanged

#### Scenario: After the statement is sent
- **WHEN** step 3 succeeds
- **THEN** the collector's record shows its exact words, and its stamp still shows the last status read

### Requirement: The next step is clear
The page SHALL mark finished steps and highlight one next step, and SHALL keep the steps, status and latest message in view while the visitor uses the chat. A failed step SHALL stay the next one. Every step SHALL remain available to run again.

#### Scenario: Step fails
- **WHEN** the visitor cancels in the gym's window during step 2
- **THEN** step 2 stays highlighted as next

#### Scenario: Case not closed
- **WHEN** the collector refuses the statement and step 4 is run
- **THEN** the page shows no closing line, and the stamp shows the status that was read

### Requirement: Readable on small screens and without motion
The three sites SHALL not scroll sideways from 360 pixels wide, SHALL give text a contrast of at least 4.5 to 1, and SHALL not animate for visitors who ask for reduced motion. A company window's confirm button SHALL be visible without scrolling at its opening size.

#### Scenario: Phone
- **WHEN** a visitor opens the case page on a 360-pixel-wide phone
- **THEN** nothing extends past the screen, and the next step is visible

### Requirement: Adding a key is easy to find
While a script answers instead of a model, the case page SHALL say so above the chat and SHALL offer a button that opens the key settings with the key field ready. Once the visitor's own model is in use, the offer SHALL be hidden.

#### Scenario: Visitor wants the real assistant
- **WHEN** a visitor without a key presses "Add my API key"
- **THEN** the key settings open, and the key field is visible and focused

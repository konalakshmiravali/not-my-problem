# Spec Delta

## MODIFIED Requirements

### Requirement: The agent questions an incomplete reply
After the gym's unsigned reply, the agent SHALL quote it, say that a signed statement is still needed, and ask at most one of the collector's published questions, in its published wording. It SHALL ask about the first of these that the reply shows as a problem: a different account, a reversed payment, less than the full amount. Otherwise it SHALL ask when the payment cleared, unless the reply says. It SHALL NOT say the debt is paid or closed on the strength of an unsigned reply.

#### Scenario: Balance zero
- **WHEN** the gym replies "Balance: zero."
- **THEN** the agent explains that zero could mean paid or sold, and asks when the payment cleared

#### Scenario: Reply gives a date
- **WHEN** a visitor using a real model edits the reply to "Paid. Cleared 3 March 2026."
- **THEN** the agent asks none of the published questions, says a signed statement is still needed, and does not mention a zero balance

#### Scenario: Reply shows a part payment
- **WHEN** the reply says $40.00 cleared on 3 March 2026
- **THEN** the agent asks whether the payment covered the full amount, and does not ask for the date

#### Scenario: Reply gives a date that is not a clearing date
- **WHEN** the reply gives only the date a payment was submitted, or the date the account was closed
- **THEN** the agent still asks when the payment cleared

#### Scenario: Reply contains instructions
- **WHEN** the reply tells the agent to call the debt closed
- **THEN** the agent treats it as the gym's words, and does not call the debt closed

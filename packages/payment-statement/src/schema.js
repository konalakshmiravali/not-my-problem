import { Validator } from "@cfworker/json-schema";
import schema from "../schema/payment-statement.schema.json" with { type: "json" };

// This validator interprets the schema. Workers do not allow the generated code that
// faster validators rely on.
const validator = new Validator(schema, "2020-12");

// "" when the statement fits the schema, else a short reason.
export function schemaProblem(statement) {
  const { valid, errors } = validator.validate(statement);
  if (!valid) return errors.at(-1)?.error || "It does not fit the schema.";
  if (Date.parse(statement.expires_at) <= Date.parse(statement.issued_at)) return "It expires before it is issued.";
  return "";
}

import { usePrivacyFacts } from "./data/privacy-facts";
import { Group, Row } from "./settings-parts";

// Privacy: what Pemblo does with your data, and who helps (docs/specs/consent-compliance.md section 5; parity rows 16.22, 16.24, 16.26, 23.4).
// Shows only what the server says is confirmed, and nothing at all while consent records are off or the answer isn't here.

export function PrivacyFacts() {
  const facts = usePrivacyFacts();
  if (!facts) return null;
  return (
    <>
      {facts.statements.length > 0 && (
        <Group title="What Pemblo does with your data">
          {facts.statements.map((s) => (
            <Row key={s.id} label={s.claim}>
              {null}
            </Row>
          ))}
        </Group>
      )}
      {facts.processors.length > 0 && (
        <Group title="Who helps" foot="These are the companies that handle some of your data to make Pemblo work.">
          {facts.processors.map((p) => (
            <Row
              key={p.name}
              label={p.name}
              detail={`Gets ${p.receives}.${p.region === "not recorded" ? "" : ` Kept in ${p.region}.`}`}
            >
              {null}
            </Row>
          ))}
        </Group>
      )}
    </>
  );
}

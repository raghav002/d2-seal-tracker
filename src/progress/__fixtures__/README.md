# Fixtures

Cut from the live Bungie manifest (version 245114.26.10.13.2000-1-bnet.66137).

- `presentationNodes.json`: DestinyPresentationNodeDefinition. The active Seals root (616318467) and the legacy Seals root (1881970629) are trimmed to the Seals kept here:
  - Active: Beyond Light, The Witch Queen, Undertaker (a Seal Bungie types as a category node) and Last Wish.
  - Legacy: Heretic.
- `records.json`: DestinyRecordDefinition for every Triumph in Beyond Light and The Witch Queen.
- `objectives.json`: DestinyObjectiveDefinition for those Triumphs' objectives and interval objectives.

Profile record states are written inline in the tests, in the same shape the live API returns. The shape was checked against a real profile response.

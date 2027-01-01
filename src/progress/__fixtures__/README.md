# Fixtures

Cut from the live Bungie manifest (version 245114.26.10.13.2000-1-bnet.66137).

- `presentationNodes.json`: DestinyPresentationNodeDefinition. The active Seals root (616318467) and the legacy Seals root (1881970629) are trimmed to the Seals kept here:
  - Active: Beyond Light, The Witch Queen, Undertaker (a Seal Bungie types as a category node) and Last Wish.
  - Legacy: Heretic.
- `records.json`: DestinyRecordDefinition for every Triumph in Beyond Light and The Witch Queen.
- `objectives.json`: DestinyObjectiveDefinition for those Triumphs' objectives and interval objectives.
- `europanCollectorBadge.json`: the Europan Collector Collections Badge (2078340986), its Titan, Hunter and Warlock set nodes, and the DestinyCollectibleDefinition for every Collectible in them. There are 22 per class: 17 shared weapons and 5 pieces of class armour.

Profile record and collectible states are written inline in the tests, in the same shape the live API returns. The shape was checked against a real profile response.
- `checklists.json`: DestinyChecklistDefinition for Jade Rabbits (1912364094, per-character) and Penguin Souvenirs (817948795, profile-wide). The penguins are the per-item breakdown of Beyond Light's *Reuniting the Eventide Rookery*.

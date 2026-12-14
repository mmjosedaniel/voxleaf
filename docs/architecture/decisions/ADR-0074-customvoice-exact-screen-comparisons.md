# ADR-0074: Exact comparisons for the CustomVoice v3 screen

## Status

Implemented for the opt-in v3 screen with synthetic coverage.
The speaker evaluation remained pending when [ADR-0082](ADR-0082-retire-standalone-tts-evaluations.md)
retired the standalone screens. [ADR-0084](ADR-0084-close-experimental-records.md)
retired the unused screen and result format.

## Decision

The opt-in CustomVoice Spanish v3 screen compares exact means for eligibility
and speaker selection. Equal overall means reach the existing ordered tie
breakers, beginning with Spanish pronunciation. Integer scores and the counts
of applicable cases determine the means. The result converts means to JSON
numbers after selection.

The CLI takes the closed `screenVersion` field and defaults to v2. V3 uses a
separate session root, session version, and result schema. The v2 evaluation and
selected speaker retain their original authority.

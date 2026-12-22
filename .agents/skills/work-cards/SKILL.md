---
name: work-cards
description: Look up Git-backed Markdown work cards by ID or section, find links before moving a card, list matching cards, or choose the next card ID. Use for work card requests, not general Markdown edits.
---

# Work cards

Follow project instructions. Run only the reports needed from the project root.
Substitute the project's ID, heading, field, value and prefix in the examples.
These commands read files. Check implementation separately for delivery claims.

## Known ID, active or archived

Go straight to the requested section when you know the full heading.

    ./gradlew explainWorkCard --card=ART-7 --section=Goal -q --console=plain

For the whole card and its outgoing links, omit the section option.
If project defaults still select a section, read the reported file for
the remaining lines. Cite the path and line numbers.

    ./gradlew explainWorkCard --card=ART-7 -q --console=plain

For links **to** a card, use the incoming reference report. It scans
inline Markdown links and can miss other formats.
Before a move, also check relative links **from** the card with the whole-card
report if their targets could change. Reuse it for any section you need.

    ./gradlew findWorkCardReferences --card=ART-7 -q --console=plain

## Find cards without an ID

Choose the default list (normally active), archived list, or an exact
match on a configured field.

    ./gradlew listWorkCards -q --console=plain
    ./gradlew listWorkCards --card-status=archived -q --console=plain
    ./gradlew listWorkCards --filter-field=size --filter-value=S -q --console=plain

## Prepare a new card

Suggest the next ID across both directories. This does not reserve it.

    ./gradlew nextWorkCardId --prefix=ART -q --console=plain

Read the project's configured example when you need its format.

    ./gradlew showWorkCardExample -q --console=plain

If settings are missing, consult project guidance or report what is missing.
Do not invent a field, template or workflow.

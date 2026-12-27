---
name: work-cards
description: Look up Git-backed Markdown work cards by ID or section, find links before moving a card, trace recent work to active cards, list matching cards, or choose the next card ID. Use for work card requests, not general Markdown edits.
---

# Work cards

Follow project instructions. Run only the reports needed from the project root.
Substitute the project's ID, heading, field, value and prefix in the examples.
These commands read files. Check implementation separately for delivery claims.

## Known ID, active or archived

Go straight to the requested section when you know the full heading.

    work-cards explain ART-7 --section Goal

For the whole card and its outgoing links, omit the section option.
If project defaults still select a section, read the reported file for
the remaining lines. Cite the path and line numbers.

    work-cards explain ART-7

For links **to** a card, use the incoming reference report. It scans
inline Markdown links and can miss other formats.
Before a move, also check relative links **from** the card with the whole-card
report if their targets could change. Reuse it for any section you need.

    work-cards references ART-7

## Find cards without an ID

Choose the default list (normally active), archived list, or an exact
match on a configured field.

    work-cards list
    work-cards list --status archived
    work-cards list --filter-field size --filter-value S

## What just finished and where can I help?

Use the project's launcher to list cards by when they last entered the archive.

    work-cards list --status archived --sort entered

Newest comes first by default. Check configured filters and direction.
If the command fails, check the launcher's options and configured sort or
completion settings before claiming recency. Leave settings unchanged.
Report unknown dates. Use the active list for open work or a trusted project
date field for chronology. ID order cannot establish recency.

Explain a relevant card without a section. Follow its local links and run
the incoming reference report on the same ID to find work linking back.
Explain each candidate card to confirm active status and cite its next
action by path and line. Links alone establish no dependency, readiness
or permission to start.

## Prepare a new card

Suggest the next ID across both directories. This does not reserve it.

    work-cards next --prefix ART

Read the project's configured example when you need its format.

    work-cards example

If settings are missing, consult project guidance or report what is missing.
Do not invent a field, template or workflow.

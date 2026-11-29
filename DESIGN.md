# SETTLE IT: Design Specification

Version 1.0. This document is the complete visual specification for Settle It. A builder should implement it literally. Where a value is given, use that value. Where a behavior is described, do not improvise an alternative.

---

## 1. Visual Identity and Mood

Settle It looks like a proceeding that matters. The room is dark wood and low light, the paper is warm parchment, the metal is aged brass, and the type is set with the ceremony of a printed playbill for a single night only. A debate arrives the way a case arrives: captioned, numbered, entered into the record, argued in acts, and decided in writing. Nothing in the interface shouts. Authority comes from margins, rules, numbering, and restraint, the way a well printed programme feels expensive before you read a word of it. The question at the top can be constitutional or it can be about a hot dog, and the room treats both with exactly the same gravity. That deadpan equality is the joke, and the design never winks at it.

Underneath the formality there is real play. The seal is a little too grand for the subject. The acts are numbered like a tragedy. A steelman restatement is entered as a formal concession, ruled and indented like a clause in a treaty. A verdict is issued with a confidence figure stated to one decimal place, as if precision itself were part of the ruling. The humour lives in the commitment to the bit, never in decoration. If a visitor smiles, it is because the room took their ridiculous question completely seriously and gave them a beautiful record of it.

**This design is:** Ceremonial, Gravitas-bearing, Deadpan, Tactile, Composed.

**This design is never:** Playful-cartoonish, Futuristic, Loud, Cluttered, Ironic-meme.

Reference feeling, not reference copying: the restraint and hairline discipline of Linear, the quiet archival confidence of Are.na, the object-like polish of Cosmos and Raycast, and the typographic ceremony of a theatrical playbill and a boxing poster from the letterpress era. Borrow their restraint and spacing discipline. Copy none of their surfaces.

---

## 2. Typography

### 2.1 Typefaces

Load via Google Fonts with `display=swap`. Every stack below must be implemented exactly, so the design degrades gracefully offline.

**Display and verdict serif: Fraunces**
Use for: the wordmark, case captions, question titles, act titles, verdict ruling lines, scorecard numerals, the confidence figure.
Google Fonts: `Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500;9..144,600;9..144,900` plus italic `9..144,400;9..144,500`.
Use the optical size axis. Set `font-variation-settings: "opsz" 144` at display sizes above 32px, `"opsz" 36` between 20px and 32px, `"opsz" 9` below 20px. Enable `SOFT` 0 and `WONK` 1 only on the wordmark and the verdict ruling line. Everywhere else `WONK` 0.
Fallback stack: `"Fraunces", "Playfair Display", Georgia, "Times New Roman", serif`

**Text serif: Source Serif 4**
Use for: all argument body copy, steelman restatements, judge reasoning, explanatory copy, transcripts.
Google Fonts: `Source Serif 4:opsz,wght@8..60,400;8..60,600` plus italic `8..60,400`.
Fallback stack: `"Source Serif 4", Charter, "Bitstream Charter", Georgia, serif`

**Protocol mono: IBM Plex Mono**
Use for: phase labels, act numbers, speaker stance tags, timestamps, turn numbers, scores in tables, buttons, form labels, the seal caption, all small caps protocol furniture.
Google Fonts: `IBM Plex Mono:wght@400;500;600`.
Fallback stack: `"IBM Plex Mono", "SF Mono", Consolas, "Liberation Mono", monospace`

**No fourth typeface.** No sans serif anywhere in the product surface. Buttons, labels, and metadata are set in IBM Plex Mono uppercase. This single decision does more for the identity than any illustration.

### 2.2 Type Scale

Base size is 17px. Scale ratio is approximately 1.25. All sizes below are fixed values, not fluid, except Display 1 which clamps as noted in Section 9.

| Token | Face | Size | Weight | Line Height | Letter Spacing | Case |
|---|---|---|---|---|---|---|
| Display 1, Verdict Ruling | Fraunces | 48px | 600 | 1.05 | -0.01em | Sentence |
| Display 2, Case Caption Question | Fraunces | 40px | 500 | 1.10 | -0.01em | Sentence |
| Heading 1, Act Title | Fraunces | 28px | 600 | 1.15 | 0 | Title |
| Heading 2, Section Title | Fraunces | 22px | 600 | 1.20 | 0 | Title |
| Heading 3, Speaker Name | Fraunces | 19px | 600 | 1.20 | 0 | Title |
| Body Large, Judge Reasoning | Source Serif 4 | 19px | 400 | 1.65 | 0 | Sentence |
| Body, Argument Text | Source Serif 4 | 17px | 400 | 1.65 | 0 | Sentence |
| Body Small | Source Serif 4 | 15px | 400 | 1.60 | 0 | Sentence |
| Caption, Serif Italic | Source Serif 4 Italic | 15px | 400 | 1.55 | 0 | Sentence |
| Protocol Label | IBM Plex Mono | 11px | 600 | 1.40 | 0.14em | Uppercase |
| Protocol Label Small | IBM Plex Mono | 10px | 500 | 1.40 | 0.12em | Uppercase |
| Data, Scores and Turns | IBM Plex Mono | 13px | 500 | 1.40 | 0.02em | As set |
| Button | IBM Plex Mono | 12px | 600 | 1.00 | 0.12em | Uppercase |

### 2.3 Typographic Treatment Rules

**Phase names:** Always IBM Plex Mono, Protocol Label size, uppercase, letter spacing 0.14em, in Brass (see Section 3). Always prefixed by a roman numeral act marker, for example `ACT II : STEELMAN`. Never in Fraunces. Never bold serif. The colon has one space on each side.

**Speaker names:** Always Fraunces Heading 3, in Ink on parchment or Parchment on dark, never in a side color. The side color appears only in the nameplate rule and the stance tag (Section 5.3). Names are never uppercase, never mono, never accompanied by an avatar image.

**Stance tags:** IBM Plex Mono, Protocol Label Small, uppercase, set inside the stance lozenge described in Section 5.3.

**The question:** Fraunces Display 2. If the question exceeds 90 characters, drop to 32px, line height 1.15. Never truncate a question. Never set a question in italic.

**Numbers:** Scores, confidence, and turn numbers are always IBM Plex Mono, tabular, never Fraunces, except the single confidence figure on the verdict card, which is Fraunces Display 1 as specified in Section 5.7. This one exception is deliberate ceremony.

**Rules for all text:** No underlined text except links inside body copy. No text shadows. No gradient text. Body copy is left aligned, never justified, never centered. Centered alignment is reserved for the case caption block, act dividers, and the verdict card only, and nowhere else in the product.

---

## 3. Color Palette

Every token below is final. Do not introduce additional colors. Opacity variants are permitted only where stated.

### 3.1 Grounds and Surfaces

| Token | Hex | Use |
|---|---|---|
| Chamber Black | `#14100B` | Page background, outermost ground |
| Chamber Wood | `#1E1710` | Raised room panels, header band, footer band |
| Chamber Panel | `#251C13` | Debate room surface, cards on dark ground |
| Chamber Panel Raised | `#2E2317` | Hover surface on dark, active phase row |
| Parchment | `#F3EAD6` | Primary light surface, verdict card, scorecard paper |
| Parchment Bright | `#F8F1DE` | Verdict card face, highest light surface |
| Parchment Dim | `#E7DAB9` | Secondary light surface, steelman block ground on light |
| Paper Shadow | `#D8C8A2` | Underside edge and inner border on parchment surfaces |

### 3.2 Ink

| Token | Hex | Use |
|---|---|---|
| Ink on Dark | `#EDE2C8` | Primary text on Chamber Black and Chamber Wood |
| Ink on Dark Dim | `#B8A888` | Secondary text on dark, timestamps, metadata |
| Ink on Light | `#1C150E` | Primary text on Parchment |
| Ink on Light Dim | `#5C4F3A` | Secondary text on Parchment, captions, footnotes |
| Ink Faint | `#8A7A5C` | Turn numbers, disabled text on light, placeholders |

### 3.3 Brass and Metal

| Token | Hex | Use |
|---|---|---|
| Brass | `#C5A253` | Primary accent, rules, seal, phase labels, focus rings |
| Brass Bright | `#E6C87A` | Hover state for brass elements, seal highlight |
| Brass Dim | `#8A713C` | Secondary rules, inactive act markers, table rules on light |
| Brass Pale | `#EFE3BE` | Fill inside the seal, highlights on parchment |

### 3.4 The Two Sides

The sides are never red versus blue. They are Bordeaux versus Verdigris: a cellar wine and a deep green bronze. Both are dark, saturated, and equally weighted, so neither side reads as the hero or the villain, and neither reads as a political party or a sports team.

| Token | Hex | Use |
|---|---|---|
| Side A, For the Motion, Bordeaux | `#7B2D26` | Nameplate rule, stance lozenge border and text on light, turn marker |
| Side A Tint | `#F1DDD3` | Side A block tint on parchment, lozenge fill |
| Side A on Dark | `#C97A6B` | Side A text and rule accents when set on Chamber grounds |
| Side B, Against the Motion, Verdigris | `#214E3A` | Nameplate rule, stance lozenge border and text on light, turn marker |
| Side B Tint | `#D9E4D2` | Side B block tint on parchment, lozenge fill |
| Side B on Dark | `#7FB08F` | Side B text and rule accents when set on Chamber grounds |

Side color discipline: a side color may appear in exactly four places per speaker block: the 3px nameplate rule, the stance lozenge, the small turn marker square, and the left border of a quoted restatement from the opposing side. Side color never fills a whole block, never colors body text, never colors a heading, and never appears as a background wash larger than the tint swatches above. Class comes from scarcity.

### 3.5 The Judge

| Token | Hex | Use |
|---|---|---|
| Judge Ink | `#2A2118` | Judge name, scorecard headings on parchment |
| Judge Brass Deep | `#9A7B2D` | Judge rule, seal outer ring, scorecard header rule |
| Judge Ground | `#EFE6CC` | Scorecard paper tint, distinct from both side tints |
| Verdict Ink | `#14100B` | The ruling line itself, darkest ink in the product |

The judge has no side color. The judge is brass and black only. That absence is how the reader knows the bench is neutral.

### 3.6 Hairlines, States, and Utility

| Token | Hex | Use |
|---|---|---|
| Hairline on Dark | `#3A2E1E` | 1px dividers on Chamber grounds |
| Hairline on Light | `#CBBD97` | 1px dividers on Parchment |
| Hairline Strong | `#A68F5A` | Table rules, caption double rules, card inner border |
| Accepted Green | `#2F5D3A` | Steelman gate accepted state only |
| Rejected Rust | `#9C3D1E` | Steelman gate rejected state only |
| Focus Ring | `#C5A253` | 2px outline, 3px offset, all interactive elements |
| Error Text | `#9C3D1E` | Form errors, same value as Rejected Rust |
| Scrim | `#0D0A06` | Modal overlay at 72 percent opacity |

Accepted Green and Rejected Rust are functional colors only. They appear on the gate indicator and nowhere else. They are not a third and fourth side.

### 3.7 Texture and Material

No photographic textures. Material is suggested by flat color plus rule work only, with two exceptions, both implemented in CSS:
1. Chamber grounds carry a very low contrast repeating vertical grain using a 1px linear gradient stripe: `repeating-linear-gradient(90deg, #14100B 0px, #14100B 3px, #16110C 3px, #16110C 4px)`. It must be invisible at a glance and visible only on close inspection.
2. Parchment surfaces carry a subtle radial vignette: `radial-gradient(120% 120% at 50% 0%, #F8F1DE 0%, #F3EAD6 62%, #EBDFC2 100%)` on the verdict card only. All other parchment surfaces are flat `#F3EAD6`.

No drop shadows on dark grounds. On light grounds, one shadow only: the verdict card uses `0 1px 0 #D8C8A2, 0 24px 48px rgba(20, 16, 11, 0.45)`. Nothing else in the product casts a shadow larger than `0 2px 8px rgba(20, 16, 11, 0.25)`.

---

## 4. Spacing and Layout System

### 4.1 Base Unit and Scale

Base unit is 8px. All spacing uses this scale only: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. No arbitrary values. Component internal padding uses 16, 24, or 32. Section gaps use 48 or 64. Page top and bottom margins use 64 on desktop.

Corner radius: the room is square cornered. Radius is 0 on panels, cards, blocks, tables, and the verdict card. Radius is 2px on buttons and input fields only. Radius is 999px on the stance lozenge and the gate pill only. Circular elements are limited to the seal and the turn marker is a square, not a circle. No other rounded shapes.

### 4.2 Page Structure

The page is a single centered column on Chamber Black. Maximum content width is 1120px. The debate room itself is narrower than the page: the transcript column is 760px maximum, centered, because a transcript is read, not scanned. The verdict card is 880px maximum. The question header and the bench may extend to 880px. Nothing in the reading flow exceeds 880px.

Page order, top to bottom:
1. Masthead band (Section 5.1)
2. Case caption and question header (Section 5.2)
3. Phase ribbon, sticky (Section 5.3 is speaker blocks; the ribbon is Section 5.4)
4. Transcript: act dividers and speaker blocks in chronological order (Sections 5.3, 5.5, 5.6)
5. The Bench: judge scorecard (Section 5.7)
6. Verdict card (Section 5.8)
7. Colophon footer (Section 5.9)

### 4.3 The Debate Room Layout

The transcript reads as a formal record, not a conversation. The governing rules:

- Turns are stacked vertically in a single column. There is no left and right alternation. Both sides use the same left margin, the same width, and the same structure. Alternating alignment is a chat pattern and is forbidden.
- Each turn is a speaker block (Section 5.5) separated from the next by 32px and a single Hairline on Dark rule at the midpoint of that gap, except where an act divider intervenes.
- A continuous vertical record line runs down the left edge of the transcript column: 1px, Hairline on Dark, positioned 0px from the column left edge, with speaker blocks indented 32px from it. Turn marker squares (8px by 8px, in the speaker side color) sit centered on this line at the height of each nameplate. The effect is a ruled ledger margin.
- Act dividers span the full transcript width and break the record line with a centered ornament (Section 5.4).
- The Bench is visually separated from the floor of the debate. The scorecard and verdict sit on parchment surfaces inside the dark room, like documents laid on the bench. This light inside dark contrast is the visual climax of the page and must not be diluted by using parchment anywhere earlier in the transcript, except the steelman block tint rule in Section 5.6.

### 4.4 Verdict Card Proportions

The verdict card is a portrait document at a 4 to 5 width to height ratio at its natural size of 880px wide by 1100px tall maximum, but its height is content driven: minimum height 720px, padding 64px on all sides on desktop. It has a double border treatment: an outer 1px Hairline Strong border, an inner 1px Hairline Strong border inset by 10px, creating the framed certificate effect. All verdict content lives inside the inner border. The card is also the shareable export: when exported as an image it renders at 1200px by 1500px with identical internal proportions and padding scaled by 1.36.

---

## 5. Component Styles

### 5.1 Masthead

Height 64px. Background Chamber Wood. Bottom border 1px Hairline on Dark, with a second 3px Brass rule directly beneath it, full width.
Left: the seal mark (Section 7) at 28px, followed by the wordmark `SETTLE IT` in Fraunces 20px, weight 600, letter spacing 0.18em, uppercase, Ink on Dark.
Center: nothing. The center stays empty.
Right: IBM Plex Mono Protocol Label Small, Ink on Dark Dim: `A DELIBERATION ROOM : EST. MMXXVI`. On narrow screens this text is hidden (Section 9).
No navigation menu, no avatar, no notification icons.

### 5.2 Question Header (Case Caption)

This block is centered and set like the caption of a filing. Background is transparent on Chamber Black. Padding 64px top, 48px bottom. Structure, top to bottom:

1. Protocol label, IBM Plex Mono, Brass: `IN THE DELIBERATION ROOM`
2. 16px gap.
3. Double rule: a 1px Hairline Strong line, 120px wide, centered, with a 3px Brass line, 120px wide, 4px below it, centered.
4. 24px gap.
5. Caption line, Source Serif 4 Italic 17px, Ink on Dark Dim: `In re: The Hot Dog Question`. The prefix `In re:` is always present, italic, and followed by the question restated as a titled matter in Title Case. The builder generates this from the raw question; the raw question is never shown verbatim here.
6. 12px gap.
7. The question itself, Fraunces Display 2, Ink on Dark, centered, maximum width 720px: for example, `Is a hot dog a sandwich?`
8. 24px gap.
9. Case meta row, IBM Plex Mono Protocol Label Small, Ink on Dark Dim, centered, items separated by a centered dot ornament `·` with 12px padding on each side: `CASE NO. 0147` · `TWO COUNSEL` · `ONE BENCH` · `STEELMAN RULE IN FORCE`
10. 32px gap, then the sides row: two equal cells, left cell right aligned, right cell left aligned, separated by a 48px centered `v.` set in Fraunces Italic 22px Brass. Each cell shows a debater name in Fraunces Heading 3 Ink on Dark, and below it the stance in IBM Plex Mono Protocol Label Small in the side on-dark color: `FOR THE MOTION` in `#C97A6B`, `AGAINST THE MOTION` in `#7FB08F`.

Border below the block: 1px Hairline on Dark full transcript width.

### 5.3 Phase Ribbon (Sticky Indicator)

A horizontal bar, height 44px, background Chamber Wood at 96 percent opacity with a 1px Hairline on Dark bottom border, sticky to the top of the viewport directly under the masthead once scrolled. Contents, left to right:
- Left: current act and phase, IBM Plex Mono Protocol Label, Brass: `ACT III : REBUTTAL`
- Center: a five segment progress rule. Five segments, each 40px wide, 2px tall, gap 6px. Completed acts in Brass. Current act in Brass Bright. Future acts in Hairline on Dark. Segments are rectangles, never dots.
- Right: turn counter, IBM Plex Mono Data, Ink on Dark Dim: `TURN 09 / 14`

The ribbon never shows a spinner, a percentage, or the word `Loading`. When the room is waiting for a turn, the right side reads `THE ROOM IS CONSIDERING` in Brass with a blinking square cursor as specified in Section 6.

### 5.4 Act Divider (Phase Divider)

Full transcript width. Padding 48px top, 32px bottom. Centered composition:
1. A hairline rule across the full width, 1px Hairline on Dark, interrupted in the center by a 48px gap.
2. In the gap, the diamond ornament: a 7px by 7px square rotated 45 degrees, border 1px Brass, fill Chamber Black.
3. 16px below the rule, centered: act marker in IBM Plex Mono Protocol Label, Brass Dim: `ACT II`
4. 8px below: act title in Fraunces Heading 1, Ink on Dark: `The Steelman`
5. 8px below: act subtitle in Source Serif 4 Italic 15px, Ink on Dark Dim, centered: `Each side shall state the other side fairly, or not at all.`

Act titles and subtitles are fixed copy:
- Act I, `Opening Statements`, subtitle: `The motion is put, and each side is heard in full.`
- Act II, `The Steelman`, subtitle: `Each side shall state the other side fairly, or not at all.`
- Act III, `Rebuttal`, subtitle: `Answer what was actually said. Nothing else is on the record.`
- Act IV, `Cross-Examination`, subtitle: `Short questions. Shorter answers.`
- Act V, `Closing Statements`, subtitle: `The last word belongs to each side in turn.`
- After Act V, a final divider variant: act marker `THE BENCH`, title `The Verdict`, subtitle: `The room will now be decided.`

### 5.5 Speaker Block

The fundamental unit of the transcript. Structure, top to bottom, left aligned, indent 32px from the record line (Section 4.3):

1. **Nameplate row.** A 3px tall, 40px wide rule in the speaker side color (Bordeaux `#7B2D26` or Verdigris `#214E3A`) on parchment contexts, or the on-dark variant on Chamber grounds. The transcript sits on Chamber Panel, so use the on-dark variants `#C97A6B` and `#7FB08F` for this rule in the live room. 8px below the rule, the nameplate line: speaker name in Fraunces Heading 3 Ink on Dark, followed by 12px gap, followed by the stance lozenge.
2. **Stance lozenge.** Inline pill, height 22px, padding 0 10px, radius 999px, background the side tint (`#F1DDD3` for Side A, `#D9E4D2` for Side B), border 1px in the side color, text IBM Plex Mono Protocol Label Small in the side color: `FOR THE MOTION` or `AGAINST THE MOTION`. On dark grounds the tint fill is used at full strength; it is a small element and reads as an enamel tag. Text inside never wraps.
3. **Meta row.** 6px below the nameplate line, IBM Plex Mono Protocol Label Small, Ink Faint (`#8A7A5C`): `TURN 04 : ACT III, REBUTTAL : 212 WORDS`. Word count is always shown. It gives the transcript its record keeping feel.
4. **Body.** 16px below the meta row, Source Serif 4 Body, Ink on Dark, maximum width 680px. Paragraph gap 16px. First paragraph of an opening statement only: the first three words are set in IBM Plex Mono Protocol Label Small uppercase Ink on Dark, a restrained nod to a drop treatment without a drop cap. No other block gets this treatment.
5. **Block footer.** 16px below the body, a 24px wide 1px Hairline on Dark rule. Nothing else. No like buttons, no reply buttons, no share icons per turn. A turn is testimony, not a post.

Debater personas are named like counsel, not like chatbots. Name format is a full invented name plus a short epithet, for example `Eleanor Voss` with stance For, and `Marcus Hale` with stance Against. Persona descriptions, if shown, appear only in the case caption sides row tooltip and nowhere in the transcript.

### 5.6 Steelman Block and the Gate

A steelman restatement is a formal concession and is set apart from ordinary argument in three ways: indent, rule, and ground.

- The entire restatement is indented an additional 24px from the speaker block body margin (total 56px from the record line).
- A 1px vertical rule in Brass Dim runs the full height of the restatement, positioned 12px to its left.
- Background is Parchment Dim at 8 percent opacity over Chamber Panel, applied as `rgba(231, 218, 185, 0.08)`, padding 20px 24px.
- Above the restatement, a label in IBM Plex Mono Protocol Label Small, Brass: `RESTATED, AS REQUIRED BY THE STEELMAN RULE`
- The restatement text itself is Source Serif 4 Body, italic, Ink on Dark. Italic is reserved in the transcript for restatements and captions only, so italic always signals quoted fairness.
- Below the restatement, 12px gap, the gate indicator (below).

**The Gate Indicator.** A pill, height 26px, padding 0 12px, radius 999px, IBM Plex Mono Protocol Label Small, with a 10px by 10px seal glyph (Section 7) at its left, 8px gap before text.
- **Accepted state:** border 1px Accepted Green `#2F5D3A`, background `rgba(47, 93, 58, 0.14)`, text `#9CC5A5`, glyph in `#9CC5A5`. Copy: `STEELMAN ACCEPTED : THE FLOOR IS YOURS`
- **Rejected state:** border 1px Rejected Rust `#9C3D1E`, background `rgba(156, 61, 30, 0.14)`, text `#E0A08A`, glyph as an outline only in `#E0A08A`. Copy: `STEELMAN REJECTED : RESTATE AND TRY AGAIN`
- **Pending state:** border 1px Hairline Strong, background transparent, text Ink on Dark Dim. Copy: `BEFORE THE BENCH FOR FAIRNESS`

When a steelman is rejected, the rejected restatement block keeps its ground and rule but its body text drops to 55 percent opacity, and the speaker block that follows it is headed by the label `SECOND ATTEMPT` in IBM Plex Mono Protocol Label Small Rejected Rust text color `#E0A08A`. A rejected steelman is never deleted from the record. The record shows the failure.

Rebuttal blocks carry a small dependency note directly under the meta row when they follow an accepted steelman: IBM Plex Mono Protocol Label Small, Brass Dim: `REBUTTAL UNLOCKED BY ACCEPTED STEELMAN, TURN 05`. This makes the protocol visible as machinery, which is the point of the product.

### 5.7 Cross-Examination

Cross-examination breaks the speaker block rhythm deliberately. It is set as a rapid exchange:

- Each question and answer is a single row, maximum width 680px, padding 12px 0, separated by 1px Hairline on Dark.
- The interrogator label is IBM Plex Mono Protocol Label Small in the interrogator side on-dark color, fixed width 120px, left column: `VOSS, Q.` for a question, `HALE, A.` for an answer.
- The text column is Source Serif 4 Body, Ink on Dark. Questions end with a question mark and are never italic. Answers are limited by the design to two lines visually; longer answers wrap but the row gains a left border 3px in the answerer side on-dark color to signal an answer running long.
- No nameplate, no stance lozenge, no word count in cross-examination. The stripping of ceremony is itself the styling: this act is faster and less formal, and the eye should feel the tempo change.

### 5.8 The Bench: Judge Scorecard

The scorecard is a parchment document. Background Parchment `#F3EAD6` with the flat finish (no vignette). Padding 40px. Border 1px Hairline Strong. It sits at the full 880px bench width.

Header, centered:
1. Seal mark (Section 7) at 40px, Judge Brass Deep.
2. 12px gap. `FROM THE BENCH` in IBM Plex Mono Protocol Label, Judge Brass Deep.
3. 8px gap. Judge name in Fraunces Heading 2, Judge Ink: for example `The Hon. A. Whitmore, Presiding`.
4. 16px gap. Double rule as in Section 5.2, in Hairline Strong and Judge Brass Deep.

**Scorecard table.** Full width inside the card. Set like an official record:
- Table header row: IBM Plex Mono Protocol Label Small, Judge Ink, uppercase, bottom border 2px Judge Ink. Columns: `CRITERION` (left, 44 percent), `FOR` (center, 18 percent), `AGAINST` (center, 18 percent), `NOTES` (left, 20 percent, hidden on narrow screens, Section 9).
- Body rows: Source Serif 4 Body Small for criterion names in Ink on Light, scores in IBM Plex Mono Data 15px weight 600 Ink on Light, notes in Source Serif 4 Italic Caption Ink on Light Dim.
- Row height 48px. Row separator 1px Hairline on Light. Alternate rows carry no shading. Official records do not zebra stripe.
- Criteria, fixed and in this order: `Strength of Argument`, `Use of Evidence`, `Fairness of Steelman`, `Responsiveness`, `Clarity`. Scores are out of 10, shown as `8.5` with one decimal, never as stars, bars, or percentages.
- Total row: top border 2px Judge Ink, criterion cell reads `TOTAL` in IBM Plex Mono Protocol Label Judge Ink, score cells in IBM Plex Mono 17px weight 600.
- The winning side total cell carries a 1px Brass border box inset by 4px. No fill, no bold color change. A ruled box is the entire celebration.

Below the table, 24px gap: judge reasoning in Source Serif 4 Body Large, Ink on Light, maximum width 640px, left aligned. Headed by `REASONING` in IBM Plex Mono Protocol Label Small, Judge Brass Deep, with 12px gap before the first paragraph.

### 5.9 Verdict Card

The hero of the product and the shareable artifact. One card, Parchment Bright `#F8F1DE` with the vignette from Section 3.7, double border from Section 4.4, centered content, padding as specified there. Contents, top to bottom:

1. Seal mark at 64px, Judge Brass Deep outer ring, Brass Pale fill, centered.
2. 20px gap. `THE VERDICT` in IBM Plex Mono Protocol Label, Judge Brass Deep, letter spacing 0.20em.
3. 16px gap. Case caption repeated in Source Serif 4 Italic 15px, Ink on Light Dim: `In re: The Hot Dog Question`
4. 24px gap. A 1px Hairline Strong rule, 160px wide, centered.
5. 32px gap. **The ruling line**, Fraunces Display 1, Verdict Ink `#14100B`, centered, maximum width 640px. Format is a short declarative sentence, for example: `The hot dog is a sandwich.` The ruling line is the largest type on the page and the only text set in Verdict Ink.
6. 16px gap. Winner line, IBM Plex Mono Protocol Label, Ink on Light: `CARRIED BY THE SIDE FOR THE MOTION` or `CARRIED BY THE SIDE AGAINST THE MOTION`, with the winning side word set in the winning side color (`#7B2D26` or `#214E3A`).
7. 40px gap. Confidence block, centered: label `CONFIDENCE OF THE BENCH` in IBM Plex Mono Protocol Label Small, Ink on Light Dim; 8px gap; the figure in Fraunces 64px weight 600 Verdict Ink, for example `72%`; 8px gap; a confidence rule below it: a 240px wide, 3px tall track in Parchment Dim `#E7DAB9` with a fill in Brass `#C5A253` whose width equals the confidence percentage. This is the only progress bar in the product and it belongs to the bench alone.
8. 40px gap. Reasoning summary: exactly three sentences maximum, Source Serif 4 Body, Ink on Light, centered, maximum width 560px.
9. 40px gap. Score strip: a single centered row in IBM Plex Mono Data, Ink on Light Dim: `FOR 41.5 : AGAINST 38.0` with the separator a centered dot. Below it, 8px gap, the dissent or concurrence line in Source Serif 4 Italic Caption, Ink on Light Dim, when present: `Concurrence filed by the bench on the matter of tacos.`
10. 48px gap. Card footer, inside the inner border: left, `SETTLE IT` in Fraunces 13px weight 600 letter spacing 0.18em uppercase Ink on Light; center, the seal glyph at 16px in Judge Brass Deep; right, `CASE NO. 0147` in IBM Plex Mono Protocol Label Small Ink on Light Dim.

Buttons below the card (outside it, on the dark ground), centered row, gap 16px: primary `SHARE THE VERDICT`, secondary `HEAR THE NEXT CASE`. Button styles in Section 5.11.

### 5.10 Colophon Footer

Background Chamber Wood, top border 1px Hairline on Dark with a 3px Brass rule above it (mirroring the masthead). Padding 48px. Centered, IBM Plex Mono Protocol Label Small, Ink on Dark Dim, three lines:
`SETTLE IT : A DELIBERATION ROOM`
`ARGUED UNDER THE STEELMAN RULE : DECIDED BY THE BENCH`
`SET IN FRAUNCES AND SOURCE SERIF 4`

### 5.11 Buttons, Inputs, and Controls

**Primary button:** background Brass `#C5A253`, text Chamber Black `#14100B`, IBM Plex Mono Button size, padding 16px 28px, radius 2px, border 1px Brass. Hover: background Brass Bright `#E6C87A`. Active: background Judge Brass Deep `#9A7B2D`, text Parchment Bright. Disabled: background Chamber Panel Raised, text Ink Faint, border Hairline on Dark.
**Secondary button:** background transparent, text Ink on Dark, border 1px Hairline Strong. Hover: border Brass, text Brass Bright. Active: background Chamber Panel Raised.
**Text input (the question field):** background Chamber Panel, border 1px Hairline on Dark, radius 2px, padding 20px 24px, Source Serif 4 19px Ink on Dark, placeholder in Source Serif 4 Italic 19px Ink Faint with copy `Put a question to the room...`. Focus: border Brass, plus focus ring per Section 3.6. The input is a single wide field styled like a line on a filing form, with a label above it in IBM Plex Mono Protocol Label Brass: `THE MOTION BEFORE THE ROOM`.
**Example question chips:** small bordered tags under the input, border 1px Hairline on Dark, radius 999px, padding 8px 14px, Source Serif 4 Italic 14px Ink on Dark Dim. Hover: border Brass Dim, text Ink on Dark. These are the one playful surface: the examples mix the grave and the trivial, for example `Should voting be mandatory?` beside `Is cereal a soup?`.
**Focus state for every interactive element:** 2px solid Focus Ring outline, 3px offset. Never remove outlines.

---

## 6. Motion

Motion in Settle It is measured, like paper being laid on a record. Nothing bounces, nothing springs, nothing loops for decoration.

**Principles:**
- Durations: micro interactions 120ms, turn entry 480ms, act divider entry 640ms, verdict reveal sequence 2400ms total staged. No duration in the product exceeds 800ms except the staged verdict sequence.
- Easing: `cubic-bezier(0.22, 1.00, 0.36, 1.00)` for entries, `cubic-bezier(0.40, 0.00, 0.20, 1.00)` for hovers and state changes. No elastic, no overshoot, no `ease-in-out` defaults.
- Movement distance: entries travel 12px maximum. This is a room, not a stage show. Elements settle into place; they do not fly.

**A new turn entering:** The speaker block fades from opacity 0 to 1 over 480ms while translating from `translateY(12px)` to 0, entry easing. The nameplate rule draws in first: its width animates from 0 to 40px over the first 240ms. Body text does not typewriter in, does not reveal word by word, and does not stream with a caret. A turn appears as a complete document, because testimony is entered whole. While the room waits, the phase ribbon shows the considering state (Section 5.3) with a single 8px square in Brass blinking by opacity steps at 1 step per second, `steps(1)` timing, no smooth pulse.

**Act divider entering:** The hairline draws from the center outward: two halves scale from 0 to full width over 640ms, entry easing, then the act title fades in over 240ms delayed by 200ms.

**The verdict moment:** Staged, and the only theatrical sequence allowed:
1. The transcript dims to 40 percent opacity over 400ms.
2. A single gavel beat: the seal on the verdict card scales from 1.06 to 1.00 over 180ms with entry easing, accompanied by a 1px Brass ring expanding from the seal to 120px diameter while fading out over 600ms. One beat only. No shake, no repeated knocks.
3. The verdict card rises 12px and fades in over 640ms.
4. The ruling line fades in 300ms after the card. The confidence figure counts up from 0 to its value over 800ms in Fraunces, tabular, entry easing. The confidence rule fill animates in step with the figure.
5. Buttons below the card fade in last, delayed 400ms after the ruling line.

**What never animates:** The masthead. The record line. Scorecard rows (the scorecard appears whole, fade only, 320ms). Body text of settled turns. The seal anywhere except the verdict moment. Backgrounds. Nothing in the product has an idle or looping animation except the considering square in the ribbon, which stops the instant a turn arrives.

**Reduced motion:** Under `prefers-reduced-motion: reduce`, all translations and the seal beat are removed, the confidence count is instant, and entries become 120ms opacity fades only.

---

## 7. Iconography

Icons are drawn marks, not pictures. The product has exactly six marks. All are inline SVG, stroke based, stroke width 1.5px at 24px viewBox unless stated, stroke color inherits `currentColor`, no fills except where specified. No emoji as icons, ever, in any state, including empty states and errors. No icon font. No stock icon library style: if a mark could appear in a generic dashboard, it does not belong here.

1. **The Seal.** The primary mark. A circle, outer ring stroke 1.5px, inner ring stroke 0.75px inset by 3px, with a small diamond at the top center of the ring gap and the letter `S` in Fraunces 600 centered inside, drawn as SVG text is forbidden: the S is a path or an embedded `<text>` element set in Fraunces with fallback Georgia, acceptable only inside this mark. Used at 28px in the masthead, 40px on the scorecard, 64px on the verdict card. This is the only mark that may appear at large sizes.
2. **The Scales.** Two pans hanging from a centered beam with a vertical post and a small finial diamond. Used once: beside `FROM THE BENCH` on the scorecard at 16px, and in the empty state. Never animated, never balanced or unbalanced: the pans are always level, because the bench is neutral until the ruling.
3. **The Column.** A single fluted column: capital, three vertical flutes, base. Used as the bullet for reasoning points and as the marker beside the steelman label at 12px. It replaces all generic bullet dots in judge content.
4. **The Gavel.** Used only on the primary call to action before a debate starts, `PUT IT TO THE ROOM`, at 14px beside the label. It appears nowhere near the verdict: the bench does not perform.
5. **The Diamond Ornament.** The 7px rotated square from Section 5.4, drawn as SVG or CSS. Used in dividers and as the separator in meta rows where a middot would be too quiet.
6. **The Quill Line.** A single horizontal rule with a short diagonal nick at its right end, suggesting a signature line. Used under the judge name on the scorecard, 120px wide.

Empty states use the Scales at 48px in Brass Dim, centered, with a Source Serif 4 Italic line below it. Error states use the Diamond Ornament in Rejected Rust. There are no other pictorial elements in the product. Photography and illustration are not used anywhere.

---

## 8. Anti-Patterns: Forbidden

The following are forbidden in any implementation, including prototypes and placeholders:

1. Purple or blue AI gradients, in any direction, on any surface, including buttons, text, and glows. Also forbidden: any gradient at all except the two material treatments specified in Section 3.7.
2. Glassmorphism: no frosted glass, no backdrop blur panels, no translucent white cards.
3. Chat bubbles, speech tails, alternating left and right message alignment, avatar circles beside messages, typing indicators with three bouncing dots.
4. Sports broadcast styling: no red versus blue side colors, no versus graphics with diagonal splits, no score bugs, no win probability worms, no bold condensed sans scoreboards.
5. Emoji as icons, as decoration, or as reaction affordances. No exceptions for empty states.
6. Confetti, fireworks, trophy animations, or any celebration effect on the verdict. The ruled box on the winning total (Section 5.8) is the entire celebration.
7. The generic Tailwind demo look: no bright white background with slate text, no indigo primary buttons, no rounded 12px cards with soft gray shadows, no Inter as the display face, no hero with a pill badge reading `Powered by AI`.
8. Neon, glow effects, outer box shadow halos, dark mode blue-black backgrounds (`#0F172A` and its family). The dark ground here is warm and woody, `#14100B`, never blue black.
9. Drop caps, pull quote styling, or magazine callouts inside argument text. Ceremony comes from structure, not decoration.
10. Star ratings, heart icons, thumbs up or down, share counts, or any social engagement furniture on turns or verdicts.
11. Sans serif display type, condensed poster type, or any typeface beyond the three specified in Section 2.1.
12. Lorem ipsum or chatbot placeholder copy (`As an AI...`) rendered in any state, including loading states. Loading copy is specified in Section 5.3.
13. Rounded corners above 2px on any rectangular surface, except the two pill elements specified in Section 4.1.
14. Multiple accent colors beyond Brass, Bordeaux, Verdigris, and the two functional gate colors, each used only as specified.

---

## 9. Responsive Behavior

Breakpoints: Desktop above 1024px. Tablet 641px to 1024px. Narrow at 640px and below. Rules below apply at Narrow unless stated. Tablet uses desktop layout with page padding reduced to 24px.

**Page and transcript (Narrow):**
- Page side padding 20px. Transcript column becomes full width. The record line moves to 0px at the content edge and speaker block indent reduces from 32px to 20px. Turn marker squares remain on the line.
- Display 2 drops to 30px, line height 1.15. Display 1 drops to 36px. Heading 1 drops to 24px.
- The sides row in the case caption stacks vertically: For cell centered, then the `v.` at 18px with 12px vertical margins, then Against cell centered.
- Case meta row wraps to two lines, dot separators retained, line height 1.8.
- Phase ribbon: the center progress segments shrink to 24px wide each. The right turn counter is hidden; the considering text shortens to `CONSIDERING`.
- Speaker block body maximum width becomes 100 percent. Steelman additional indent reduces from 24px to 12px, padding to 16px.
- Cross-examination: the label column shrinks to 84px and wraps to two lines if needed; text column takes the remainder.
- Masthead right text hidden. Masthead height remains 64px.

**Scorecard (Narrow):**
- Card padding reduces to 24px. The `NOTES` column is hidden entirely. Remaining columns: `CRITERION` 52 percent, `FOR` 24 percent, `AGAINST` 24 percent. Scores remain IBM Plex Mono 15px. Row height becomes 52px to preserve tap comfort. The table never scrolls horizontally: a scrolling official record is a failed record.

**Verdict card (Narrow):**
- Card padding reduces to 32px vertical, 24px horizontal. Inner border inset reduces to 6px.
- The ruling line drops to 36px (matching Display 1 Narrow). Confidence figure drops to 48px. Confidence rule width becomes 180px.
- Score strip wraps to two centered lines if needed. Card footer stacks: wordmark line, then seal glyph, then case number, each centered, 8px gaps.
- Buttons below the card stack full width, primary on top, gap 12px.
- The exported share image does not change: it always renders at the desktop proportions in Section 4.4 regardless of the viewer device.

**General (all breakpoints):** Minimum tap target 44px for buttons and chips. Body text never drops below 15px. No horizontal scrolling at any width down to 320px. Sticky ribbon remains sticky at all widths.

---

## 10. Sample Content Styling

Exact renderings of the four signature elements. Builders: match these structures and values precisely.

### 10.1 A Speaker Nameplate

Visual rendering:

```
━━━━━━━━ (3px rule, 40px wide, #C97A6B)
Eleanor Voss   [ FOR THE MOTION ]
TURN 04 : ACT III, REBUTTAL : 212 WORDS
```

Specification: the rule is the Side A on-dark color `#C97A6B`, 3px tall, 40px wide. 8px below it, `Eleanor Voss` in Fraunces 19px weight 600, Ink on Dark `#EDE2C8`. 12px to its right on the same baseline, the stance lozenge: background `#F1DDD3`, border 1px `#7B2D26`, radius 999px, padding 4px 10px, text `FOR THE MOTION` in IBM Plex Mono 10px weight 500, letter spacing 0.12em, color `#7B2D26`. 6px below the nameplate line, the meta row in IBM Plex Mono 10px weight 500, letter spacing 0.12em, color `#8A7A5C`. The turn marker, an 8px square in `#C97A6B`, sits on the record line at the vertical center of the name.

For Side B the identical structure uses `#7FB08F` for the rule and marker, lozenge background `#D9E4D2`, lozenge border and text `#214E3A`, name `Marcus Hale`, tag `AGAINST THE MOTION`.

### 10.2 A Phase Divider

Visual rendering:

```
───────────────  ◆  ───────────────
              ACT II
          The Steelman
   Each side shall state the other side fairly, or not at all.
```

Specification: a 1px rule in `#3A2E1E` spans the transcript width with a 48px centered gap. In the gap, a 7px square rotated 45 degrees, 1px border `#C5A253`, fill `#14100B`, vertically centered on the rule. 16px below, `ACT II` centered in IBM Plex Mono 11px weight 600, letter spacing 0.14em, color `#8A713C`. 8px below, `The Steelman` centered in Fraunces 28px weight 600, color `#EDE2C8`. 8px below, the subtitle centered in Source Serif 4 Italic 15px, color `#B8A888`, maximum width 520px. Block padding: 48px above the rule, 32px below the subtitle.

### 10.3 A Steelman Block

Visual rendering:

```
┃  RESTATED, AS REQUIRED BY THE STEELMAN RULE
┃  "My friend argues that a sandwich is defined by its
┃   filling's hospitality: two pieces of bread receiving
┃   what lies between them. On his account, the bun
┃   qualifies, and I grant the definition is a fair one."
┃
┃  [SEAL GLYPH] STEELMAN ACCEPTED : THE FLOOR IS YOURS
```

(The bracketed note above marks position only. In the product the glyph is the Seal mark from Section 7, never a text checkmark or emoji.)

Specification: the block is indented 56px total from the record line. A 1px vertical rule in `#8A713C` runs its full height, 12px left of the text. Background `rgba(231, 218, 185, 0.08)`, padding 20px 24px. The label sits at the top in IBM Plex Mono 10px weight 500, letter spacing 0.12em, color `#C5A253`, with the Column mark at 12px to its left, outside the rule. The restatement follows 12px below in Source Serif 4 Italic 17px, line height 1.65, color `#EDE2C8`. The gate pill follows 16px below the restatement, inside the block: height 26px, padding 0 12px, radius 999px, border 1px `#2F5D3A`, background `rgba(47, 93, 58, 0.14)`, Seal glyph at 10px in `#9CC5A5`, 8px gap, text `STEELMAN ACCEPTED : THE FLOOR IS YOURS` in IBM Plex Mono 10px weight 500, letter spacing 0.12em, color `#9CC5A5`.

### 10.4 The Judge's Ruling Line

Visual rendering, on the verdict card:

```
              THE VERDICT
        In re: The Hot Dog Question
     ────────────────────────────
     The hot dog is a sandwich.
     CARRIED BY THE SIDE FOR THE MOTION
```

Specification: `THE VERDICT` centered in IBM Plex Mono 11px weight 600, letter spacing 0.20em, color `#9A7B2D`. 16px below, the caption centered in Source Serif 4 Italic 15px, color `#5C4F3A`. 24px below, a 1px rule in `#A68F5A`, 160px wide, centered. 32px below the rule, the ruling itself centered in Fraunces 48px weight 600, line height 1.05, letter spacing -0.01em, color `#14100B`, maximum width 640px: `The hot dog is a sandwich.` 16px below, the winner line centered in IBM Plex Mono 11px weight 600, letter spacing 0.14em, color `#1C150E`, reading `CARRIED BY THE SIDE` followed by `FOR THE MOTION` set in `#7B2D26` (or `AGAINST THE MOTION` in `#214E3A` when the Against side carries it). Nothing appears beside or behind the ruling line: no quotation marks, no seal watermark, no underline. It stands alone on the parchment, which is why it lands.

---

## Appendix: Implementation Checklist

- Three typefaces only: Fraunces, Source Serif 4, IBM Plex Mono, with the exact fallback stacks in Section 2.1.
- Every color taken from Section 3. No new hex values.
- Transcript is a single left aligned column on a ruled record line. No chat patterns anywhere.
- Parchment appears only at the Bench and in the steelman tint. The verdict card is the only vignette.
- The seal is the only large graphic element in the product.
- Motion timings and easings exactly as Section 6, with reduced motion respected.
- No item from Section 8 present in any state, including loading and empty states.

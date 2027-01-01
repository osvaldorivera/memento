# memento product memory

This document is the durable product memory for future work in this repository.
Read it before changing interactions, animation, profile data, or the desktop host.

## Purpose

memento makes finite time visible as one mark for every week from age zero through
the user's chosen lifespan estimate. It is a Stoic prompt for attention and
intentional living. It is not a game, a health tool, a prediction, a calendar, or
a surface for casually editing the past.

## Unchanging product rules

- A week is a week. Keep the complete table visible or reachable in every view;
  never paginate, sample, or silently truncate it.
- The elapsed boundary comes only from the profile's deliberately entered age.
  The remaining boundary comes only from its estimate. Always call the latter an
  estimate, not a prediction.
- Inspecting, hovering, focusing, or selecting a dot is read-only. It must never
  change age, estimate, elapsed weeks, milestones, activity, or profile data.
- Age and lifespan edits are consequential model changes. Put them behind an
  explicit settings flow and a review/confirmation step. Navigation keys and
  pointer gestures must never edit them.
- Profiles are separate tables for separate people or perspectives. Keep each
  profile's age, estimate, activities, theme, shape, and milestones together;
  switching profiles is explicit and local. Support multiple named loved-one
  profiles without a small fixed count limit; never require a birth date.
- Never ask for or infer a birth date. Milestone dates are optional annotations
  mapped relative to the entered age and the current date. Do not collect health
  data, telemetry, or remote account data.
- Activity totals are rough time-equivalents, not claims about particular weeks
  or dates. Keep them clearly labeled and easy to compare or export.

The web app must never upload a plaintext table or a decryption key. Cloud saves require explicit opt-in. Send authenticated ciphertext over HTTPS only.
Use the same Blood rules on every host. The web app keeps its own encrypted
device storage. Show when the sample or a temporary session is active.
Require explicit review before replacing or erasing profiles.

## Visual and interaction rules

- The grid is the main object. Its meaning must remain clear with motion disabled.
- Dot centers and outer bounds stay fixed during hover and animation. Hover may
  animate only translucent inner fill, light, or a restrained highlight in place.
  Never push, pull, shift, resize, reorder, or make weeks appear to advance.
- Elapsed weeks are filled; estimated remaining weeks are outlined. The present
  marker remains red in every theme. Blood red is the default; passive blue is an
  alternative. Milestone brackets annotate endpoints without replacing status.
- Replay is temporary and must not alter saved age or table state. Honor system
  reduced-motion settings and provide a visible pause control where motion runs.
- The Mac desktop field stays transparent, reversible, and below ordinary app
  windows. It must not become key, steal focus, intercept clicks intended for an
  app window, or affect window selection. Keep desktop coverage in its own
  reversible setting. Real Mission Control and multi-display behavior requires
  an interactive Mac review; source inspection is not proof of those behaviors.

## Change review

Before shipping an interaction, ask:

1. Does it help someone see finite time or reflect on how they spend it?
2. Can it imply that past time is editable or that future time is predicted?
3. Does inspecting a mark cause any write? It must not.
4. Do all weeks, status distinctions, and estimate disclaimers remain clear?
5. Does motion preserve every dot's exact position and status, and stop for
   reduced-motion users?
6. Can a desktop interaction steal focus from, cover, or intercept an app window?
7. Is personal data still local, optional, and limited to what the feature needs?

If a feature fails these checks, do not add it. Prefer removing an effect over
adding explanatory UI to defend an effect that distracts from the table.

## Activities are a reflection on time already lived

A daily average can describe an amount of time. It cannot establish when an
activity happened. Keep the distinction clear when a milestone and an activity
share a dot. Fill a single continuous sequence of lived weeks in saved order.
Each minute counts once, with a shared daily limit of 1,440 minutes. Changing
the estimate alone must never change the time represented by an activity.
Leave the present and every future week free. Hiding the colors preserves the
entries. Each profile keeps its own list.

## Current known verification boundary

The Mac overlay is designed below normal app windows and does not explicitly
request first responder status on a dot click. Mission Control transitions,
Spaces, display hot-plug, and focus behavior still need live testing on macOS.
Do not mark those items verified based only on a successful build or a static
source check.

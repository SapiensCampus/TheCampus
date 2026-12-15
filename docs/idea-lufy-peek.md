# Idea parked: Lufy peeking, eyes that follow you

Built and tried on the invite and sign-up steps (Dec 2026), then taken off the page.
Kept here, with its code still in the repo, to use somewhere later.

## What it is

- Lufy's head, big, peeking up from the bottom of a dark panel. On phones he peeks
  up from the dark band above the question.
- His pupils are live:
  - they follow the cursor anywhere on the page;
  - while you type in a field, they look toward the end of what you've typed;
  - in a password field they look up and away ("not peeking");
  - he blinks every few seconds.
- He rises up from the bottom when the page opens.
- A speech bubble above his head (hand font, cream, hard yellow shadow) can say
  something per screen. What we used:
  - invite: "Psst. Got the code?"
  - sign-up: "You're in! Now save your spot."
  - log-in: "Oh hey, welcome back."

## Where the code is

- `web/src/screens/start/LufyPeek.jsx`: the default export `LufyPeek({ say })` is
  the whole thing. It is not rendered anywhere right now; the same file exports
  `RoleRows`, which is in use.
- `web/public/lufy-head-eyeless.webp`: `lufy-head.webp` with the baked pupils
  painted out (OpenCV inpaint), so live pupils can sit on top.
- Styles: `.lp-head`, `.lp-eye`, `.lp-say`, `lp-rise`, `lp-blink` in
  `web/src/screens/start-auth.css`.

To bring him back, render `<LufyPeek say="…" />` inside a positioned, dark,
`overflow: hidden` box (as `.ob-panel` / `.ob-band` did in `Start.jsx`).

## Numbers worth keeping

All in pixels of the 900 × 697 head image:

- Pupil rest spots: (330, 389) and (574, 389), nudged off the nose so they can move
  both ways. The painted-out originals were at (344, 389) and (560, 389).
- Pupil diameter: 72.
- Room each pupil may travel inside its lens (left, right, up, down):
  left eye 50 / 20 / 19 / 19, right eye 20 / 50 / 19 / 19. The sideways room
  narrows by 30% near the top and bottom, for the rounded lens corners. Without
  these limits the pupils slide over the glasses frame.

## Sizes that worked

- Desktop panel: head width `min(165%, 1090px)`, pushed down 30% of its own
  height, so the glasses and the top of the nose show.
- Phone band: head width `min(100vw, 420px)`, pushed down 34%.
- Smaller and centred, with the whole head showing, also worked, but the user
  preferred the big peek.

## Tried with it and dropped

- Outlined role words drifting behind him (later kept, without Lufy, as rows of
  mascots).
- The six role mascots as draggable stickers round him.
- A soft yellow glow behind the head.

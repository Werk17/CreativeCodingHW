/*
 * Overprint: the drawn assets, as SVG on a 64 x 64 grid.
 *
 * {player}, {echo}, {gate}, {loop}, {ink}, {line}, {paper} and {eye} are filled in from
 * the chosen ink set, so each drawing works in every colourway. To redraw a
 * character, edit the shapes here. Keep the eyes at (25,37) and (39,37):
 * simplegame.js adds the pupils so they can look around.
 */
(function (root) {
  "use strict";

  const BODY = "M33 5C35 14 53 23 53 39a21 19 0 0 1-42 0C11 25 29 18 33 5Z";
  // Two running poses. The body is drawn over the top of the legs.
  const LEGS = [
    '<path d="M24 52l-5 8h-6M41 52l5 5 5-3"/>',
    '<path d="M24 52l-6 3-3-5M41 52l3 8h7"/>',
  ];
  const legs = (pose) => `<g fill="none" stroke="{ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${LEGS[pose]}</g>`;
  const eyes = '<circle cx="25" cy="37" r="6.5" fill="{eye}"/><circle cx="39" cy="37" r="6.5" fill="{eye}"/>';
  // The black outline sits a little off the colour, like a hurried print.
  const outline = (width) => `<path d="${BODY}" transform="translate(1.6 1.4)" fill="none" stroke="{line}" stroke-width="${width}" stroke-linejoin="round"/>`;

  const player = (pose) => `${legs(pose)}<path d="${BODY}" fill="{player}"/>
    <path d="M17 41a15 14 0 0 0 9 12" fill="none" stroke="{eye}" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    ${outline(2.6)}${eyes}<path d="M28 48q5 4 9 0" fill="none" stroke="{eye}" stroke-width="2.6" stroke-linecap="round"/>`;

  const echo = (pose) => `${legs(pose)}<path d="${BODY}" fill="{echo}"/>
    <path d="M46 28c5 6 6 16 1 23" fill="none" stroke="{line}" stroke-width="2" stroke-dasharray="1 4" stroke-linecap="round"/>
    ${outline(2.6)}${eyes}
    <path d="M17 28l12 5M47 28l-12 5" stroke="{line}" stroke-width="4" stroke-linecap="round"/>
    <path d="M27 51q5-5 10 0" fill="none" stroke="{line}" stroke-width="3" stroke-linecap="round"/>`;

  const bold = (cracked) => (pose) => `${legs(pose)}
    <path d="M15 27L7 11l15 7ZM49 27l8-16-15 7Z" fill="{ink}"/>
    <path d="${BODY}" fill="{echo}"/>${outline(3.6)}${eyes}
    <path d="M16 27l13 6M48 27l-13 6" stroke="{line}" stroke-width="5" stroke-linecap="round"/>
    <path d="M22 47h20l-3 7H25Z" fill="{line}"/><path d="M25 47l3 4 3-4ZM33 47l3 4 3-4Z" fill="{eye}"/>
    ${cracked ? '<path d="M34 8l-4 8 6 5-5 7M52 36l-6 2 3 5-6 4" fill="none" stroke="{paper}" stroke-width="3" stroke-linejoin="round"/>' : ""}`;

  const SPRITES = {
    player0: player(0),
    player1: player(1),
    echo0: echo(0),
    echo1: echo(1),
    bold0: bold(false)(0),
    bold1: bold(false)(1),
    cracked0: bold(true)(0),
    cracked1: bold(true)(1),
    // An echo where you slipped: only the outline printed, so it can't touch you.
    hollow: `<path d="${BODY}" fill="{paper}" fill-opacity=".6" stroke="{echo}" stroke-width="3" stroke-dasharray="5 5"/>
      <path d="M20 37h9M35 37h9" stroke="{echo}" stroke-width="3" stroke-linecap="round"/>`,
    // The way out: a window cut in the sheet, with a registration target.
    gate: `<path d="M4 4h56v56H4Z" fill="{gate}"/><path d="M4 4h56v7H11v49H4Z" fill="{ink}" opacity=".2"/>
      <g fill="none" stroke="{ink}"><path d="M4 4h56v56H4Z" stroke-width="4"/>
      <circle cx="33" cy="34" r="10" stroke-width="3"/><path d="M33 18v32M17 34h32" stroke-width="3" stroke-linecap="round"/></g>`,
    // Ink bottle: half a slip.
    bottle: `<path d="M24 16h16v9c10 3 14 9 14 17v14H10V42c0-8 4-14 14-17Z" fill="{paper}"/>
      <path d="M11 41q10-6 21 0t21 0v15H11Z" fill="{player}"/>
      <path d="M24 16h16v9c10 3 14 9 14 17v14H10V42c0-8 4-14 14-17Z" fill="none" stroke="{ink}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M21 6h22v11H21Z" fill="{ink}"/>`,
  };

  function svg(name, ink, size = 64) {
    const extra = { eye: ink.eye || "#ffffff", line: ink.dark ? "#120f24" : ink.ink };
    const body = SPRITES[name].replace(/\{(\w+)\}/g, (_, key) => extra[key] || ink[key]);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${body}</svg>`;
  }

  root.OverprintArt = { names: Object.keys(SPRITES), svg };
})(globalThis);

/* work.js
   Gives every project its animal, and every smaller one a jellyfish. Which animal it is, and its colours,
   can be written in index.html (data-creature, data-colours). Without that the next one of the list comes. */
const Work = (() => {
  "use strict";
  if (!GL || !Creatures) return null;
  const { $, $$, node } = Page, wild = Creatures.names.filter((n) => !Creatures.KINDS[n].tame), taken = $$(".project").map((el) => el.dataset.creature), free = wild.filter((n) => !taken.includes(n)), animals = [];
  const JELLIES = [["#7fe7ff", "#ffffff", "#4fc4ff"], ["#ff9ad5", "#fff0fa", "#ff5fb4"], ["#ffcf7a", "#fff6e0", "#ff9a3d"], ["#a8ff9e", "#f4fff0", "#4fe07a"], ["#b9a4ff", "#f6f1ff", "#8a63ff"]];

  $$(".project").forEach((el, i) => {
    const kind = wild.includes(el.dataset.creature) ? el.dataset.creature : free.shift() || wild[i % wild.length], colours = el.dataset.colours?.trim().split(/[\s,]+/), light = colours?.[2] || Creatures.KINDS[kind].tint[2], species = $(".species", el);
    const say = node("div", { className: "project__say" }, ...[...el.children].filter((k) => k !== species)), home = node("div", { className: "project__home" }), pet = node("div", { className: "project__pet" }, home, species); say.dataset.clear = ""; if (species) species.dataset.clear = ""; el.append(say, pet); el.style.setProperty("--glow", light);
    const one = Creatures.add(home, kind, colours, { size: 1.06, side: i % 2 ? -1 : 1 }); animals.push(one); el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") one.want = 0.26; }); el.addEventListener("pointerleave", () => { one.want = 0; });
  });
  $$(".repos a").forEach((el, i) => { const home = node("i"); el.append(home); const one = Creatures.add(home, "jelly", JELLIES[i % JELLIES.length], { size: 1.16 }); for (const [on, v] of [["pointerenter", 0.9], ["focus", 0.9], ["pointerleave", 0], ["blur", 0]]) el.addEventListener(on, (e) => { if (!v || !e.pointerType || e.pointerType === "mouse") one.want = v; }); });
  for (const el of $$("[data-creature]:not(.project)")) animals.push(Creatures.add(el, el.dataset.creature, null, { size: +el.dataset.size || 1 }));
  return { animals };
})();

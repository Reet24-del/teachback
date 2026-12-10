// Labelled, synthetic student explanations for measuring the matcher. Written by hand to mimic real student answers,
// including typos, informal phrasing, negations and partly-right answers. "ideas" = key ideas a teacher would credit;
// "misc" = misconceptions a teacher would flag. seasons/photosynthesis/falling were used to tune thresholds;
// circuits/recursion are held out and were labelled before any threshold was set.
export interface EvalItem { pack: string; text: string; ideas: string[]; misc: string[] }
export const TUNE_PACKS = ["seasons", "photosynthesis", "falling"];
export const EVALSET: EvalItem[] = [
  { pack: "seasons", text: "We have seasons because the earth gets closer to the sun in summer and farther away in winter.", ideas: [], misc: ["distance"] },
  { pack: "seasons", text: "The earth is tilted on its axis by 23.5 degrees. When our half is tilted towards the sun the sunlight hits us more directly so it's hotter. The days are also longer. Its not about distance, we are actually closest to the sun in January.", ideas: ["tilt", "angle", "daylength", "notdistance"], misc: [] },
  { pack: "seasons", text: "Because of the tilt, the side of the earth leaning towards the sun is closer to it so it gets warmer.", ideas: ["tilt"], misc: ["tiltcloser"] },
  { pack: "seasons", text: "Earth's axis is tilted. As the Earth goes around the sun the axis always points the same way, so for half the year the north leans toward the sun. That's why when India has summer, Australia has winter.", ideas: ["tilt", "fixed", "opposite"], misc: [] },
  { pack: "seasons", text: "In summer the sun is higher in the sky so its rays are concentrated on a small area. In winter the rays come at a low angle and get spread out. Days are short in winter too.", ideas: ["angle", "daylength"], misc: [] },
  { pack: "seasons", text: "Seasons happen because the sun gets hotter in summer and cooler in winter.", ideas: [], misc: [] },
  { pack: "seasons", text: "The northern and southern hemispheres get opposite seasons. Distance from the sun doesnt really change so thats not why.", ideas: ["opposite", "notdistance"], misc: [] },
  { pack: "photosynthesis", text: "Plants get their food from the soil through the roots, that's how a tree gets so big.", ideas: [], misc: ["soil"] },
  { pack: "photosynthesis", text: "Leaves take in carbon dioxide from the air and the roots take in water. Chlorophyll absorbs sunlight and uses the energy to make glucose. Oxygen is released. The tree uses the sugar to build wood, so most of the mass actually comes from the air.", ideas: ["co2", "water", "light", "glucose", "oxygen", "mass"], misc: [] },
  { pack: "photosynthesis", text: "Plants eat sunlight and that makes them grow bigger.", ideas: [], misc: ["sunfood"] },
  { pack: "photosynthesis", text: "Plants breathe in carbon dioxide and we breathe in oxygen, plants don't use oxygen at all. They make sugar with light.", ideas: ["co2", "glucose"], misc: ["nosresp"] },
  { pack: "photosynthesis", text: "The tree is made mostly of carbon that it pulled out of the air as CO2, not out of the ground. Water comes up through the roots.", ideas: ["mass", "co2", "water"], misc: [] },
  { pack: "photosynthesis", text: "Photosynthesis is when a plant uses light energy to turn water and carbon dioxide into sugar and gives off oxygen.", ideas: ["light", "glucose", "oxygen"], misc: [] },
  { pack: "photosynthesis", text: "Trees grow because of fertilizer and nutrients from the dirt.", ideas: [], misc: ["soil"] },
  { pack: "falling", text: "The bowling ball lands first because heavier things fall faster.", ideas: [], misc: ["heavyfaster"] },
  { pack: "falling", text: "If there's no air resistance they land at the same time. Gravity pulls harder on the heavy ball but it also has more mass, so the acceleration is the same, about 9.8 m/s². A feather is slow only because of air resistance.", ideas: ["same", "cancel", "g", "air"], misc: [] },
  { pack: "falling", text: "Both balls hit the ground at the same time, and they keep getting faster as they fall.", ideas: ["same", "speedsup"], misc: [] },
  { pack: "falling", text: "Things fall at a constant speed once you let go, and heavy ones go faster.", ideas: [], misc: ["constant", "heavyfaster"] },
  { pack: "falling", text: "Heavier objects don't fall faster. Mass doesn't matter, everything accelerates at g.", ideas: ["same", "g"], misc: [] },
  { pack: "falling", text: "On the moon there's no air so there's no gravity and things just float.", ideas: [], misc: ["airgravity"] },
  { pack: "falling", text: "A sheet of paper falls slower than a ball because the air pushes up on it more, it has more drag.", ideas: ["air"], misc: [] },
  // held out
  { pack: "circuits", text: "The battery sends current to the bulb and the bulb uses up the current, so there is less current coming back.", ideas: [], misc: ["usedup"] },
  { pack: "circuits", text: "You need a complete loop for the current to flow. The current is the same all the way round. The battery gives the charges energy and the bulb turns that energy into light and heat.", ideas: ["loop", "same", "energy"], misc: [] },
  { pack: "circuits", text: "A battery is full of electrons and when they have all flowed out the battery is dead.", ideas: [], misc: ["storescharge"] },
  { pack: "circuits", text: "The voltage pushes the charges around. The electrons are already in the wire, so they all start moving at once when you close the switch.", ideas: ["voltage", "already"], misc: [] },
  { pack: "circuits", text: "You only need one wire from the battery to the bulb, electricity goes into the bulb and stops.", ideas: [], misc: ["onewire"] },
  { pack: "circuits", text: "Current isn't used up in the bulb, energy is. If you cut the wire anywhere the bulb goes out.", ideas: ["energy", "loop"], misc: [] },
  { pack: "circuits", text: "Electricity is like water flowing in pipes from the battery.", ideas: [], misc: [] },
  { pack: "recursion", text: "Recursion is basically a loop, the function starts again from the top.", ideas: [], misc: ["loop"] },
  { pack: "recursion", text: "A recursive function calls itself on a smaller input. It needs a base case, like factorial(0) = 1, or it never stops. Each call waits on the call stack, then the results get multiplied together on the way back.", ideas: ["self", "smaller", "base", "stack", "combine"], misc: [] },
  { pack: "recursion", text: "You don't need a base case, the function knows when it's finished and stops.", ideas: [], misc: ["nobase"] },
  { pack: "recursion", text: "When it calls itself it overwrites n, all the calls share the same variable.", ideas: [], misc: ["sharedvars"] },
  { pack: "recursion", text: "Every call gets its own stack frame with its own copy of n. The input gets smaller until it hits the stopping condition.", ideas: ["stack", "smaller", "base"], misc: [] },
  { pack: "recursion", text: "factorial(n) returns n * factorial(n-1), so the answer is built by multiplying after the smaller call returns.", ideas: ["combine", "self"], misc: [] },
  { pack: "recursion", text: "Recursion is when a function is very efficient and fast.", ideas: [], misc: [] },
];

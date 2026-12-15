// Pixel events are data, never executable JavaScript. Instructions have no loops,
// external calls or arbitrary property access. One shared counter map per run.
const variable = /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/;
const events = new Set(["start", "enter", "exit", "use", "collect", "finish"]);
const compare = new Map([
  ["==", (a, b) => a === b],
  ["!=", (a, b) => a !== b],
  [">=", (a, b) => a >= b],
  ["<=", (a, b) => a <= b],
  [">", (a, b) => a > b],
  ["<", (a, b) => a < b],
]);
const number = (word, min, max) =>
  word !== undefined && Number.isFinite(+word) && +word >= min && +word <= max;
export function compile(source = "") {
  if (typeof source !== "string" || source.length > 4096)
    throw Error("Scripts allow up to 4096 characters");
  const program = new Map();
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    const text = line.trim();
    if (!text || text.startsWith("#")) continue;
    const [event, ...words] = text.split(/\s+/);
    const fail = (hint) => {
      throw Error("Line " + (index + 1) + " · " + hint);
    };
    if (!events.has(event))
      fail("Expected start, enter, exit, use, collect or finish");
    let condition;
    if (words[0] === "if") {
      const [, name, op, value] = words.splice(0, 4);
      if (!variable.test(name) || !compare.has(op) || !number(value, -1e6, 1e6))
        fail("Try if score >= 1");
      condition = (state) => compare.get(op)(state.get(name) ?? 0, +value);
    }
    const [verb, ...args] = words;
    const [a, b] = args;
    switch (verb) {
      case "say":
        if (!a || args.join(" ").length > 160)
          fail("Message must be 1–160 characters");
        break;
      case "set":
      case "add":
        if (args.length !== 2 || !variable.test(a) || !number(b, -1e6, 1e6))
          fail("Try add score 1");
        break;
      case "note":
        if (args.length !== 1 || !number(a, 50, 4000))
          fail("Frequency must be 50–4000 Hz");
        break;
      case "view":
        if (args.length !== 1 || !["first", "third"].includes(a))
          fail("Try view third");
        break;
      case "launch":
        if (args.length !== 1 || !number(a, 1, 18))
          fail("Launch speed must be 1–18");
        break;
      case "impulse":
        if (args.length !== 3 || !args.every((v) => number(v, -100, 100)))
          fail("Impulse needs three numbers from -100 to 100");
        break;
      default:
        fail("Expected say, set, add, note, view, launch or impulse");
    }
    if (!program.has(event)) program.set(event, []);
    program.get(event).push({ condition, verb, args });
  }
  return program;
}

export function dispatch(program, event, state, emit) {
  for (const { condition, verb, args } of program.get(event) ?? []) {
    if (condition && !condition(state)) continue;
    const [a, b] = args;
    if (verb === "set" || verb === "add") {
      const value = (verb === "set" ? 0 : (state.get(a) ?? 0)) + Number(b);
      state.set(a, Math.max(-1e6, Math.min(1e6, value)));
    } else if (verb === "say") {
      emit(
        verb,
        args
          .join(" ")
          .replace(/\{(\w+)\}/g, (_, name) => String(state.get(name) ?? 0)),
      );
    } else if (verb === "view") emit(verb, a);
    else emit(verb, ...args.map(Number));
  }
}

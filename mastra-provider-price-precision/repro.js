// SPDX-License-Identifier: MIT
// Three observed prices in USD per million tokens. See README for source lines.
const examples = [
  ["openai/gpt-5.2", "input", 1.75, "$2"],
  ["openai/gpt-5.6-luna", "output", 1.2, "$1"],
  ["kunavo/claude-haiku-4-5", "output", 3.5, "$4"],
];

for (const [model, tokens, price, observed] of examples) {
  // All three prices exercise the branch for values of at least one dollar.
  const local = "$" + price.toFixed(0);
  if (local !== observed) throw new Error("Rounding example failed for " + model);
  const fields = [model, tokens, "$" + price.toFixed(2), observed, local];
  if (typeof document === "undefined") {
    console.log(fields.join("\t"));
  } else {
    const row = document.getElementById("prices").insertRow();
    for (const field of fields) row.insertCell().textContent = field;
  }
}

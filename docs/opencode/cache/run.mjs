import { example, bounds, report } from "./lab.mjs"

const [model = example, count] = process.argv.slice(2)
if (count !== undefined && !/^\d{1,7}$/.test(count)) throw RangeError("reads")
const reads = count === undefined ? bounds(model).initial : Number(count)
process.stdout.write(report(model,reads))

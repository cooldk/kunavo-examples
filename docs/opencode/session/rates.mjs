// Offline USD snapshot from https://kunavo.com/pricing.json on 2026-12-22.
// base and high are [input, output] per million tokens.
export const rates = {
  "claude-fable-5": {"context": 1000000, "output": 128000, "base": [7, 35]},
  "claude-fable-5-1": {"context": 1000000, "output": 128000, "base": [7, 35]},
  "claude-fable-5-2": {"context": 1000000, "output": 128000, "base": [5.6, 28]},
  "claude-haiku-4-5": {"context": 200000, "output": 64000, "base": [0.7, 3.5]},
  "claude-haiku-5-5": {"context": 1000000, "output": 128000, "base": [0.07, 0.35], "above": 100000, "high": [0.35, 1.75]},
  "claude-opus-4-6": {"context": 1000000, "output": 128000, "base": [3.5, 17.5]},
  "claude-opus-4-7": {"context": 1000000, "output": 128000, "base": [3.5, 17.5]},
  "claude-opus-4-8": {"context": 1000000, "output": 128000, "base": [3.5, 17.5]},
  "claude-opus-5": {"context": 1000000, "output": 128000, "base": [3.5, 17.5]},
  "claude-opus-5-5": {"context": 1000000, "output": 128000, "base": [2.8, 14]},
  "claude-sonnet-4-6": {"context": 1000000, "output": 128000, "base": [2.1, 10.5]},
  "claude-sonnet-5": {"context": 1000000, "output": 128000, "base": [1.4, 7]},
  "claude-sonnet-5-5": {"context": 1000000, "output": 128000, "base": [1.4, 7]},
  "gpt-5-5": {"context": 1050000, "output": 128000, "base": [2, 12], "above": 272000, "high": [4, 18]},
  "gpt-5-6-sol": {"context": 1050000, "output": 128000, "base": [2, 12], "above": 272000, "high": [4, 18]},
  "gpt-5-6-terra": {"context": 1050000, "output": 128000, "base": [0.7, 4.2], "above": 272000, "high": [1.4, 6.3]},
  "gpt-6-1-sol": {"context": 1050000, "output": 128000, "base": [0.8, 4], "above": 272000, "high": [1.6, 6]},
  "gpt-6-1-terra": {"context": 1050000, "output": 128000, "base": [0.4, 2], "above": 272000, "high": [0.8, 3]},
  "gpt-6-2-astra": {"context": 1050000, "output": 128000, "base": [3.2, 16], "above": 272000, "high": [6.4, 24]},
  "gpt-6-2-sol": {"context": 1050000, "output": 128000, "base": [0.8, 4], "above": 272000, "high": [1.6, 6]},
  "gpt-6-astra": {"context": 1050000, "output": 128000, "base": [4, 20], "above": 272000, "high": [8, 30]},
  "gpt-6-luna": {"context": 1050000, "output": 128000, "base": [0.04, 0.2], "above": 272000, "high": [0.08, 0.3]},
  "gpt-6-sol": {"context": 1050000, "output": 128000, "base": [0.8, 4], "above": 272000, "high": [1.6, 6]}
};

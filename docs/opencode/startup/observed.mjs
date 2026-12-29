// Reduced observations from isolated CLI runs. No keys or user data.
export const observed = {
  "date": "2026-12-30",
  "platform": "macOS arm64",
  "runsPerCell": 3,
  "versions": [
    "2.6.7",
    "2.7.0"
  ],
  "catalog": {
    "2.6.7": {
      "bundled": 23,
      "public-file": 22
    },
    "2.7.0": {
      "bundled": 22,
      "public-file": 22
    }
  },
  "states": {
    "slow": [
      {
        "exit": 0,
        "gets": [],
        "ids": []
      },
      {
        "exit": 1,
        "gets": [],
        "ids": []
      }
    ],
    "ready": [
      {
        "exit": 0,
        "gets": [],
        "ids": [
          "gatewaylab/custom"
        ]
      },
      {
        "exit": 0,
        "gets": [],
        "ids": [
          "gatewaylab/custom"
        ]
      }
    ],
    "missing": [
      {
        "exit": 0,
        "gets": [
          "/openai/v1/models"
        ],
        "ids": [
          "gatewaylab/custom"
        ]
      },
      {
        "exit": 0,
        "gets": [
          "/openai/v1/models"
        ],
        "ids": [
          "gatewaylab/custom"
        ]
      }
    ],
    "ok": [
      {
        "exit": 0,
        "gets": [
          "/openai/v1/models"
        ],
        "ids": [
          "gatewaylab/lab-extra",
          "gatewaylab/lab-model"
        ]
      },
      {
        "exit": 0,
        "gets": [
          "/openai/v1/models"
        ],
        "ids": [
          "gatewaylab/lab-extra",
          "gatewaylab/lab-model"
        ]
      }
    ]
  }
}

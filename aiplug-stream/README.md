# Why a complete chat stream can show no token count

We operate Kunavo and used AI to prepare and test this local replay. It runs the published AIPlug 0.2.5 JavaScript client with an in-memory fetch stub. The host is reserved for testing. All messages, credentials and counts are synthetic.

One stream carries the word `Hello`, a choice ending with `finish_reason: "stop"`, and a usage record with 7 prompt and 3 completion tokens. Move only the usage record. The response text stays the same.

| Placement of the usage record | Total tokens observed on AIPlug 0.2.5 |
| --- | --- |
| Before the final choice, as a control | 10 |
| In the same frame as the final choice | Missing |
| In a later frame with `choices: []`, before `[DONE]` | Missing |

A missing count should be treated as unknown. Inferring zero would understate the usage of this synthetic request.

## Run it locally

Use Node.js 20.19 or later. Installation retrieves two pinned packages. The replay requires no API key or network connection.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
~~~

The test **passes when it reproduces the table**. To try the built-in OpenAI provider with the same fake endpoint, run `node replay.mjs openai`. To require all three totals to equal 10 in a candidate build, run `node replay.mjs --check` in a separate copy with that build installed. The last command is expected to fail with 0.2.5.

## What to inspect

Check the outgoing request first. This script asserts `stream_options.include_usage` was true. In the [Chat Completions API](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), the corresponding usage frame can have an empty choices array. A consumer that stops on the choice's finish reason can miss it. See the [transport parser](https://github.com/mgks/aiplug/blob/ad916c65d8c9dc189f59dbe168b251051e2962e3/src/providers/openai/index.ts#L392-L429) and the [public stream iterator](https://github.com/mgks/aiplug/blob/ad916c65d8c9dc189f59dbe168b251051e2962e3/src/client.ts#L163-L168).

Our [proposed change to the shared parser](https://github.com/mgks/aiplug/pull/4) retains the usage record in both of these cases. A provider that sends a finish reason and leaves the stream open without any terminal frame or EOF may require caller cancellation. Use a timeout for live streams.

For a live request, also check for interrupted streams and buffering proxies with the [streaming troubleshooting guide](https://kunavo.com/guides/llm-api-streaming-errors?utm_source=github.com&utm_medium=referral&utm_campaign=aiplug_stream_1217&utm_content=usage). Live requests may incur charges.

## Check a URL separately

After installing the dependencies, run `node paths.mjs` to see what the client appends to two base URLs. Both requests are intercepted in memory. [Compare the paths](https://cooldk.github.io/kunavo-examples/endpoints/?client=aiplug) with those of two other clients.

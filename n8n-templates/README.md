# n8n workflows for review and video generation

Import one of these JSON files into n8n, then configure the model and your own credentials. The three text workflows use the built-in OpenAI credential and a configurable base URL and model. The product-video workflow uses Header Auth and Kunavo’s video API. No API keys, saved executions or customer data are included.

| Workflow | What it does | Configure before activation |
|---|---|---|
| [Extract and validate contact details](01-extract-and-validate.json) | Parses form text, validates the result, retries once, then asks the submitter for missing details | Model credential and model id |
| [Draft FAQ support replies](02-support-replies-from-faq.json) | Matches a local FAQ, drafts a reply, and lets a reviewer approve, edit or escalate | Your FAQ, model, reviewer notification and delivery action |
| [Draft posts from RSS](03-rss-to-reviewed-drafts.json) | Drafts up to three new feed items per run, then asks a reviewer to approve, edit or skip each | Feed URL, model, reviewer notification and draft destination |
| [Generate a product video](04-generate-a-product-video.json) | Submits one five-second 720p Seedance 2 Mini clip and polls its video ID | Select the same Header Auth credential on both HTTP Request nodes. Give each intended clip a unique request key. |

The notification, delivery and storage placeholders must be replaced with your own integrations. In particular, send `$execution.resumeFormUrl` only to the intended reviewer; treat that review link as private. The FAQ workflow acknowledges a webhook immediately and keeps the review form separate from the customer's browser.

The RSS template marks the feed items as seen before selecting up to three. Extra items on that run are skipped, not queued. Adjust this if you need a backlog.

## Generate a product video

Download the JSON and choose **Import from File** in n8n. Set the Header Auth name to `Authorization` and its value to `Bearer` followed by a space and your own Kunavo key. Set the prompt and request key in **Clip settings**. A new submission can charge your Kunavo balance. If polling stops, enter the existing video ID in `resumeVideoId` to resume that job.

On November 29, 2026, n8n 2.41.4 imported the file. A local test service exercised success, queued jobs, failed jobs and resuming a saved ID. This replay generated no video.

## Validation

The three text workflows were exercised on n8n 2.41.4 on 2026-10-01 using a real Kunavo endpoint and Claude Sonnet 5: extraction success, missing-contact fallback, FAQ approval/edit/escalation, RSS approval/edit/skip and repeat-run deduplication. Other providers and versions may behave differently. The JSON-object guard was tightened on 2026-10-03 and checked locally with null, array, scalar, malformed and valid model outputs.

GitHub distribution is available now. These files have **not yet been accepted into the n8n official template library**.

## Reproduce the three text workflows

```bash
mkdir -p /tmp/kunavo-n8n-test-copies
python3 gen_templates.py . /tmp/kunavo-n8n-test-copies
```

The second directory receives test copies with a placeholder credential id; it does not contain a key. The generator produces workflows 01–03. Workflow 04 is available from the table above.

Optional [Kunavo setup guide](https://kunavo.com/docs/integrations/n8n?utm_source=github&utm_medium=template&utm_campaign=i06-n8n). The repository is maintained by Kunavo's operator.

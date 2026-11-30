# Price a five-second video before generation

[Watch the 31-second tutorial on X](https://x.com/hellocooldk/status/2127207931343221128) or download the [MP4](price-a-five-second-video.mp4) and [English subtitles](price-a-five-second-video.en.srt). The tutorial has English narration and captions burned into the picture.

The following commands read Kunavo’s public USD catalog and extract the 720p rate for Seedance 2 Mini. They need `curl` and `jq`. They do not submit a generation request.

```sh
curl -fsS https://kunavo.com/pricing.json -o prices.json
jq '.models[] | select(.id == "seedance-2-mini")
    | .pricing.tiers.options[] | select(.id == "720p")
    | {resolution: .id, usd_per_second: .price_usd,
       five_seconds_usd: (.price_usd * 5)}' prices.json
```

On November 30, 2026, the catalog returned $0.0526 per second for that tier. Five seconds at that rate came to $0.263. The footage is Kunavo’s previously published five-second sample, billed at $0.263 on November 26. Running a new video request can incur a charge. [View the original clip, prompt, and four-model comparison](https://kunavo.com/guides/seedance-2-mini-vs-fast-vs-2-vs-2-5?utm_source=github&utm_medium=referral&utm_campaign=video_price_walkthrough_20261130).

### Reproduce the quote in ComfyUI

Install [Kunavo Video Price Quote](https://registry.comfy.org/nodes/comfyui-kunavo-video-quote) and open its [example canvas](https://github.com/cooldk/comfyui-kunavo-video-quote/blob/0dfe30e58b3413b78d35228ec678325ea752fa11/example_workflows/video-quote.json). Keep `seedance-2-mini`, `720p`, and `5` in the price node, then queue the workflow. The preview shows the current price in USD from the public catalog. You can run it without an API key, a GPU, or a video generation request.

SHA-256 for the downloadable MP4:

```text
531a7f408c43aac1a02818a668f45233c6cec5abd4269386068136f4275b8913  price-a-five-second-video.mp4
```

package lab;

import com.openai.client.okhttp.OpenAIOkHttpClient;
import com.openai.helpers.ChatCompletionAccumulator;
import com.openai.models.chat.completions.ChatCompletionCreateParams;
import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicInteger;

public final class OpenAiProbe {
    public static void main(String[] args) throws Exception {
        Fixture.run("OpenAI Java SDK", "4.119.0", base -> {
            var client = OpenAIOkHttpClient.builder().baseUrl(base).apiKey(Fixture.AUTH_PLACEHOLDER)
                    .maxRetries(0).timeout(Duration.ofSeconds(10)).build();
            try {
                var params = ChatCompletionCreateParams.builder().model(Fixture.MODEL)
                    .addUserMessage("Synthetic tool-call stream; do not execute tools.").build();
                var accumulator = ChatCompletionAccumulator.create();
                var events = new AtomicInteger();
                try (var stream = client.chat().completions().createStreaming(params)) {
                    stream.stream().forEach(chunk -> { events.incrementAndGet(); accumulator.accumulate(chunk); });
                }
                var choice = accumulator.chatCompletion().choices().get(0);
                var tools = new ArrayList<Fixture.Tool>();
                for (var tc : choice.message().toolCalls().orElseThrow()) {
                    var f = tc.asFunction();
                    tools.add(new Fixture.Tool(f.id(), f.function().name(), f.function().arguments()));
                }
                return new Fixture.Reply(tools, choice.finishReason().toString(), events.get());
            } finally { client.close(); }
        });
    }
}

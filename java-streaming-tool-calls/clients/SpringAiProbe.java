package lab;

import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.openai.setup.OpenAiSetup;
import io.micrometer.observation.ObservationRegistry;
import java.util.List;
import java.util.Map;
import java.time.Duration;
import java.util.ArrayList;

public final class SpringAiProbe {
    public static void main(String[] args) throws Exception {
        Fixture.run("Spring AI", "2.1.0", base -> {
            // Same public setup factories as the model builder, retained for explicit close.
            var sync = OpenAiSetup.setupSyncClient(base, Fixture.AUTH_PLACEHOLDER, null, null, null,
                null, false, false, Fixture.MODEL, Duration.ofSeconds(10), 0, null, Map.of(),
                ObservationRegistry.NOOP, null, List.of());
            var async = OpenAiSetup.setupAsyncClient(base, Fixture.AUTH_PLACEHOLDER, null, null, null,
                null, false, false, Fixture.MODEL, Duration.ofSeconds(10), 0, null, Map.of(),
                ObservationRegistry.NOOP, null, List.of());
            try {
            var model = OpenAiChatModel.builder().openAiClient(sync).openAiClientAsync(async).options(OpenAiChatOptions.builder()
                .baseUrl(base).apiKey(Fixture.AUTH_PLACEHOLDER).model(Fixture.MODEL)
                .maxRetries(0).timeout(Duration.ofSeconds(10)).build()).build();
            var responses = model.stream(new Prompt("Synthetic tool-call stream; do not execute tools."))
                .collectList().block(Duration.ofSeconds(15));
            if (responses == null) throw new AssertionError("no stream result");
            ChatResponse lastWithTools = null;
            for (var response : responses) {
                if (response.getResult() != null && response.getResult().getOutput().hasToolCalls()) lastWithTools = response;
            }
            if (lastWithTools == null) throw new AssertionError("no tool-call response");
            var tools = new ArrayList<Fixture.Tool>();
            for (var tc : lastWithTools.getResult().getOutput().getToolCalls()) {
                tools.add(new Fixture.Tool(tc.id(), tc.name(), tc.arguments()));
            }
            String finish = lastWithTools.getResult().getMetadata().getFinishReason();
            return new Fixture.Reply(tools, "TOOL_CALLS".equals(finish) ? "tool_calls" : finish, responses.size());
            } finally {
                try { async.close(); } finally { sync.close(); }
            }
        });
    }
}

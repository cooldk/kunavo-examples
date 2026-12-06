package lab;

import dev.langchain4j.model.openai.OpenAiStreamingChatModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.chat.response.PartialToolCall;
import dev.langchain4j.model.chat.response.StreamingChatResponseHandler;
import dev.langchain4j.data.message.UserMessage;
import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

public final class LangChainProbe {
    public static void main(String[] args) throws Exception {
        Fixture.run("LangChain4j", "1.24.1", base -> {
            var model = OpenAiStreamingChatModel.builder().baseUrl(base).apiKey(Fixture.AUTH_PLACEHOLDER)
                .modelName(Fixture.MODEL).timeout(Duration.ofSeconds(10)).logRequests(false).logResponses(false).build();
            var result = new CompletableFuture<ChatResponse>();
            var events = new AtomicInteger();
            var request = ChatRequest.builder().messages(UserMessage.from("Synthetic tool-call stream; do not execute tools.")).build();
            model.chat(request, new StreamingChatResponseHandler() {
                @Override public void onPartialToolCall(PartialToolCall call) { events.incrementAndGet(); }
                @Override public void onCompleteResponse(ChatResponse response) { result.complete(response); }
                @Override public void onError(Throwable error) { result.completeExceptionally(error); }
            });
            var response = result.get(15, TimeUnit.SECONDS);
            var tools = new ArrayList<Fixture.Tool>();
            for (var tc : response.aiMessage().toolExecutionRequests()) {
                tools.add(new Fixture.Tool(tc.id(), tc.name(), tc.arguments()));
            }
            String finish = response.finishReason().toString();
            return new Fixture.Reply(tools, "TOOL_EXECUTION".equals(finish) ? "tool_calls" : finish, events.get());
        });
    }
}

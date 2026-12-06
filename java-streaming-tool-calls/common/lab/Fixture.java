package lab;

import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

/** A synthetic Chat Completions peer. It never invokes a model or executes a tool. */
public final class Fixture {
    public static final String MODEL = "synthetic-stream-fixture";
    public static final String AUTH_PLACEHOLDER = "loopback-placeholder";
    public record Tool(String id, String name, String arguments) {}
    public record Reply(List<Tool> tools, String finishReason, int observedEvents) {}
    @FunctionalInterface public interface Probe { Reply read(String baseUrl) throws Exception; }

    private static String quote(String s) {
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }
    private static String call(int index, String id, String name, String arguments) {
        return "{\"index\":" + index
            + (id == null ? "" : ",\"id\":" + quote(id) + ",\"type\":\"function\"")
            + ",\"function\":{" + (name == null ? "" : "\"name\":" + quote(name) + ",")
            + "\"arguments\":" + quote(arguments) + "}}";
    }
    private static String event(String delta, String finish) {
        return "data: {\"id\":\"chatcmpl-synthetic\",\"object\":\"chat.completion.chunk\","
            + "\"created\":0,\"model\":" + quote(MODEL)
            + ",\"choices\":[{\"index\":0,\"delta\":" + delta
            + ",\"finish_reason\":" + (finish == null ? "null" : quote(finish)) + "}]}\n\n";
    }
    public static List<String> events(boolean parallel) {
        var xs = new ArrayList<String>();
        xs.add(event("{\"role\":\"assistant\",\"content\":\"\"}", null));
        xs.add(event("{\"tool_calls\":[" + call(0, "call_stock", "lookup_stock", "") + "]}", null));
        if (parallel) xs.add(event("{\"tool_calls\":[" + call(1, "call_price", "lookup_price", "") + "]}", null));
        xs.add(event("{\"tool_calls\":[" + call(0, null, null, "{\"sku\":\"sam") + "]}", null));
        if (parallel) xs.add(event("{\"tool_calls\":[" + call(1, null, null, "{\"currency\":\"U") + "]}", null));
        xs.add(event("{\"tool_calls\":[" + call(0, null, null, "ple-7\"}") + "]}", null));
        if (parallel) xs.add(event("{\"tool_calls\":[" + call(1, null, null, "SD\",\"sku\":\"sample-7\"}") + "]}", null));
        xs.add(event("{}", "tool_calls"));
        xs.add("data: [DONE]\n\n");
        return List.copyOf(xs);
    }
    public static List<String> events(String scenario) {
        if ("single".equals(scenario)) return events(false);
        var interleaved = events(true);
        if ("interleaved_parallel".equals(scenario)) return interleaved;
        if ("contiguous_parallel".equals(scenario)) {
            // Identical deltas; only ordering changes to finish index 0 before index 1.
            return List.of(interleaved.get(0), interleaved.get(1), interleaved.get(3),
                interleaved.get(5), interleaved.get(2), interleaved.get(4),
                interleaved.get(6), interleaved.get(7), interleaved.get(8));
        }
        throw new IllegalArgumentException("unknown scenario: " + scenario);
    }
    private static void require(boolean ok, String why) {
        if (!ok) throw new AssertionError(why);
    }
    public static void run(String client, String version, Probe probe) throws Exception {
        String eventUnit = switch (client) {
            case "OpenAI Java SDK" -> "ChatCompletionChunk";
            case "Spring AI" -> "ChatResponse";
            case "LangChain4j" -> "onPartialToolCall_callback";
            default -> "unspecified";
        };
        var summaries = new ArrayList<String>();
        int assertions = 0, failures = 0;
        for (String scenario : List.of("single", "interleaved_parallel", "contiguous_parallel")) {
            boolean parallel = !"single".equals(scenario);
            var requests = new AtomicInteger();
            var sentEvents = new AtomicInteger();
            var serverFailure = new AtomicReference<Throwable>();
            var server = HttpServer.create(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), 0), 0);
            List<String> events = events(scenario);
            server.createContext("/v1/chat/completions", exchange -> {
                try {
                    requests.incrementAndGet();
                    require(exchange.getRemoteAddress().getAddress().isLoopbackAddress(), "non-loopback peer");
                    require(exchange.getRequestMethod().equals("POST"), "expected POST");
                    String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                    require(body.contains(MODEL), "synthetic model missing");
                    require(body.replaceAll("\\s+", "").contains("\"stream\":true"), "stream missing");
                    // Header values are intentionally never recorded.
                    exchange.getResponseHeaders().set("Content-Type", "text/event-stream");
                    exchange.sendResponseHeaders(200, 0);
                    try (var out = exchange.getResponseBody()) {
                        for (String e : events) {
                            out.write(e.getBytes(StandardCharsets.UTF_8));
                            out.flush();
                            sentEvents.incrementAndGet();
                            Thread.sleep(10);
                        }
                    }
                } catch (Throwable e) { serverFailure.set(e); exchange.close(); }
            });
            server.start();
            String prefix = "{\"case\":" + quote(scenario);
            try {
                Reply reply = probe.read("http://127.0.0.1:" + server.getAddress().getPort() + "/v1");
                require(serverFailure.get() == null, "local server failure: " + serverFailure.get()); assertions++;
                require(requests.get() == 1, "expected exactly one local HTTP request"); assertions++;
                var expected = new ArrayList<Tool>();
                expected.add(new Tool("call_stock", "lookup_stock", "{\"sku\":\"sample-7\"}"));
                if (parallel) expected.add(new Tool("call_price", "lookup_price", "{\"currency\":\"USD\",\"sku\":\"sample-7\"}"));
                require(reply.tools().size() == expected.size(), "wrong tool count"); assertions++;
                for (int i = 0; i < expected.size(); i++) {
                    require(reply.tools().get(i).id().equals(expected.get(i).id()), "wrong ID at " + i); assertions++;
                    require(reply.tools().get(i).name().equals(expected.get(i).name()), "wrong name at " + i); assertions++;
                    require(reply.tools().get(i).arguments().equals(expected.get(i).arguments()), "wrong arguments at " + i); assertions++;
                }
                require("tool_calls".equals(reply.finishReason()), "wrong finish reason: " + reply.finishReason()); assertions++;
                summaries.add(prefix + ",\"status\":\"passed\",\"http_requests\":" + requests.get()
                    + ",\"sse_events_including_done\":" + events.size()
                    + ",\"observed_client_events\":" + reply.observedEvents()
                    + ",\"observed_client_events_unit\":" + quote(eventUnit)
                    + ",\"tool_count\":" + reply.tools().size()
                    + ",\"exact_ids_names_arguments\":true,\"finish_reason\":\"tool_calls\"}");
            } catch (Throwable error) {
                failures++;
                Throwable cause = error;
                while (cause.getCause() != null) cause = cause.getCause();
                summaries.add(prefix + ",\"status\":\"failed\",\"http_requests\":" + requests.get()
                    + ",\"sse_events_sent_before_stop\":" + sentEvents.get()
                    + ",\"error_type\":" + quote(cause.getClass().getName())
                    + ",\"error_message\":" + quote(String.valueOf(cause.getMessage())) + "}");
                System.err.println("Case " + scenario + " failed:");
                error.printStackTrace(System.err);
            } finally { server.stop(0); }
        }
        System.out.println("{\"checked_at\":" + quote(Instant.now().toString()) + ",\"client\":" + quote(client)
            + ",\"version\":" + quote(version) + ",\"java\":" + quote(System.getProperty("java.version"))
            + ",\"cases\":[" + String.join(",", summaries) + "],\"assertions_passed\":" + assertions
            + ",\"cases_failed\":" + failures + ",\"real_model_calls\":0,\"tool_executions\":0}");
        if (failures != 0) throw new AssertionError(failures + " synthetic case(s) failed");
    }
}

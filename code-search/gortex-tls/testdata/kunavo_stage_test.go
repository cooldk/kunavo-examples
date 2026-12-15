// Loaded through a Go overlay in Gortex. Model responses and graph data are synthetic.
package provider_test

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/zzet/gortex/internal/llm"
	"github.com/zzet/gortex/internal/llm/agent"
	"github.com/zzet/gortex/internal/llm/provider"
	"github.com/zzet/gortex/internal/llm/provider/openaicompat"
)

const (
	kunavoDefaultID  = "claude-haiku-4-5"
	kunavoFixtureKey = "offline-fixture-only"
)

type wireMsg struct{ Role, Content string }
type wireRequest struct {
	Model    string
	Messages []wireMsg
	Budget   int `json:"max_completion_tokens"`
}
type answerFunc func(n int, req wireRequest) (int, string)

// Keep the preset URL, Host, headers, schema mode and HTTP client intact.
// The test transport dials only the loopback TLS listener. Certificate
// verification uses httptest's trust root and the loopback IP SAN.
func loopback(t *testing.T, model string, answer answerFunc) (llm.Provider, *atomic.Int32) {
	t.Helper()
	t.Setenv("GORTEX_LLM_PROVIDER", "kunavo")
	t.Setenv("GORTEX_LLM_EFFORT", "")
	t.Setenv("GORTEX_LLM_MODEL", model)
	t.Setenv("OPENAI_API_KEY", "ignored-offline-key")
	t.Setenv("KUNAVO_API_KEY", "  "+kunavoFixtureKey+"  ")
	cfg := (llm.Config{}).MergeEnv()
	if model == "" {
		model = kunavoDefaultID
	}
	if _, ok := cfg.ActiveCustom(); !ok {
		t.Fatal("Kunavo preset missing. Check the Gortex revision.")
	}
	if cfg.ActiveModel() != model {
		t.Fatalf("wrong active model %q", cfg.ActiveModel())
	}
	p, err := provider.New(cfg)
	if err != nil {
		t.Fatal(err)
	}
	c, ok := p.(*openaicompat.Client)
	if !ok || c.Name() != "kunavo" ||
		c.SchemaMode != openaicompat.SchemaPromptOnly ||
		c.URL != "https://api.kunavo.com/v1/chat/completions" {
		t.Fatal("wrong preset or route")
	}
	count := new(atomic.Int32)
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := int(count.Add(1))
		if r.TLS == nil || r.Method != http.MethodPost || r.Host != "api.kunavo.com" ||
			r.URL.RequestURI() != "/v1/chat/completions" ||
			r.Header.Get("Content-Type") != "application/json" ||
			r.Header.Get("Authorization") != "Bearer "+kunavoFixtureKey {
			t.Error("unexpected route or authentication")
			http.Error(w, "bad request", 400)
			return
		}
		b, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		var req wireRequest
		var fields map[string]json.RawMessage
		if err != nil || json.Unmarshal(b, &req) != nil ||
			json.Unmarshal(b, &fields) != nil ||
			req.Model != model || len(req.Messages) == 0 {
			t.Error("wrong model or invalid request")
			http.Error(w, "bad request", 400)
			return
		}
		for _, name := range []string{"response_format", "tools", "tool_choice", "reasoning_effort", "max_tokens"} {
			if _, sent := fields[name]; sent {
				t.Errorf("unexpected %s", name)
			}
		}
		status, text := answer(n, req)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		if status != 200 {
			_, _ = io.WriteString(w, `{"error":{"type":"fixture","message":"denied"}}`)
			return
		}
		_, _ = fmt.Fprintf(w, `{"choices":[{"message":{"role":"assistant","content":%s}}],"usage":{"prompt_tokens":17,"completion_tokens":6,"prompt_tokens_details":{"cached_tokens":3}}}`, encodeContent(text))
	}))
	t.Cleanup(srv.Close)
	t.Cleanup(func() { _ = p.Close() })
	tr := srv.Client().Transport.(*http.Transport).Clone()
	tr.Proxy = nil
	tr.TLSClientConfig.ServerName = "127.0.0.1"
	tr.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
		if addr != "api.kunavo.com:443" {
			return nil, fmt.Errorf("unexpected target %q", addr)
		}
		return (&net.Dialer{Timeout: time.Second}).DialContext(ctx, "tcp", srv.Listener.Addr().String())
	}
	c.HTTPClient.Transport = tr
	c.HTTPClient.Timeout = 3 * time.Second
	return p, count
}

func encodeContent(s string) []byte {
	b, _ := json.Marshal(s) // strings always encode as JSON
	return b
}

func TestKunavoStage(t *testing.T) {
	t.Run("agent_search_callers_final", func(t *testing.T) {
		p, n := loopback(t, "", func(i int, req wireRequest) (int, string) {
			msgs := req.Messages
			last := msgs[len(msgs)-1]
			if req.Budget != 512 || last.Role != "user" ||
				!strings.Contains(last.Content, "JSON Schema:") ||
				!strings.Contains(last.Content, `"query"`) ||
				!strings.Contains(last.Content, `"text"`) {
				t.Error("tool schema or budget missing")
			}
			for _, m := range msgs[:len(msgs)-1] {
				if strings.Contains(m.Content, "Respond with a single JSON object that conforms exactly") {
					t.Error("schema leaked into earlier conversation state")
				}
			}
			switch i {
			case 1:
				return 200, "Here is the lookup.\n" + `{"tool":"search_symbols","args":{"query":"LoadConfig"}}`
			case 2:
				if len(msgs) < 3 ||
					!strings.Contains(msgs[len(msgs)-2].Content, "Tool result (search_symbols):") ||
					!strings.Contains(msgs[len(msgs)-2].Content, "internal/config.LoadConfig") {
					t.Error("missing symbol results")
				}
				return 200, `{"tool":"get_callers","args":{"id":"internal/config.LoadConfig"}}`
			case 3:
				if len(msgs) < 3 ||
					!strings.Contains(msgs[len(msgs)-2].Content, "Tool result (get_callers):") ||
					!strings.Contains(msgs[len(msgs)-2].Content, "internal/daemon.Bootstrap") {
					t.Error("missing callers")
				}
				return 200, `{"tool":"final_answer","args":{"text":"cmd/gortex.main and internal/daemon.Bootstrap"}}`
			}
			t.Error("unexpected extra turn")
			return 400, ""
		})
		a, err := agent.New(p, agent.GortexTools(llm.MockBackend{}, llm.Scope{}))
		if err != nil {
			t.Fatal(err)
		}
		answer, steps, err := a.Run(t.Context(), "", "Who calls LoadConfig?", 4)
		if err != nil || answer != "cmd/gortex.main and internal/daemon.Bootstrap" ||
			n.Load() != 3 || len(steps) != 5 ||
			steps[0].Tool != "search_symbols" ||
			steps[2].Tool != "get_callers" || steps[4].Kind != "final" {
			t.Fatalf("invalid transcript: steps=%d err=%v", len(steps), err)
		}
		want := llm.TokenUsage{InputTokens: 51, OutputTokens: 18, CacheReadTokens: 9}
		if a.LastUsage() != want {
			t.Fatalf("usage = %+v", a.LastUsage())
		}
	})
	t.Run("open_args_and_hollow_retry", func(t *testing.T) {
		p, n := loopback(t, "claude-sonnet-4-6", func(i int, req wireRequest) (int, string) {
			if req.Budget != 192 ||
				!strings.Contains(req.Messages[0].Content, `"args":{"type":"object"}`) {
				t.Error("expected open tool args")
			}
			if i == 1 {
				return 200, ""
			}
			return 200, `{"tool":"lookup","args":{"id":"fixture"}}`
		})
		r, err := p.Complete(t.Context(), llm.CompletionRequest{
			Messages:  []llm.Message{{Role: llm.RoleUser, Content: "find"}},
			Shape:     llm.ShapeToolCall,
			Tools:     []llm.ToolSpec{{Name: "lookup"}},
			MaxTokens: 192,
		})
		if err != nil || n.Load() != 2 ||
			r.Text != `{"tool":"lookup","args":{"id":"fixture"}}` || r.Usage.InputTokens != 17 {
			t.Fatalf("wrong retry result: attempts=%d err=%v", n.Load(), err)
		}
	})
	for _, c := range []struct {
		name          string
		status        int
		reply, reason string
	}{
		{"malformed_reply", 200, "not JSON", "response carried no JSON"},
		{"unregistered_tool", 200, `{"tool":"unknown","args":{}}`, "unknown tool"},
		{"denied_once", 401, "", "status 401"},
	} {
		t.Run(c.name, func(t *testing.T) {
			p, n := loopback(t, "", func(_ int, _ wireRequest) (int, string) { return c.status, c.reply })
			a, err := agent.New(p, agent.GortexTools(llm.MockBackend{}, llm.Scope{}))
			if err != nil {
				t.Fatal(err)
			}
			answer, steps, err := a.Run(t.Context(), "", "Who calls LoadConfig?", 2)
			if err == nil ||
				!strings.Contains(err.Error(), c.reason) ||
				strings.Contains(err.Error(), kunavoFixtureKey) ||
				answer != "" || len(steps) != 0 || n.Load() != 1 {
				t.Fatalf("expected clean failure without tool dispatch: %s", c.name)
			}
		})
	}
}

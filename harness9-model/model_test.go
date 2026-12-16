// Kunavo's operator prepared this offline example with AI assistance.
// Only synthetic requests reach the in-memory transport.
package modelcheck

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"strings"
	"testing"

	"github.com/ZhangShenao/harness9/v2"
)

type transport func(*http.Request) (*http.Response, error)

func (f transport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestModelArgument(t *testing.T) {
	t.Setenv("LLM_PROVIDER", "kunavo")
	t.Setenv("LLM_MODEL", "claude-sonnet-4-6")
	t.Setenv("KUNAVO_BASE_URL", "https://gateway.invalid/v1")
	t.Setenv("KUNAVO_API_KEY", "fixture-only")
	t.Setenv("OPENAI_API_KEY", "other-fixture")
	t.Setenv("OPENAI_ORG_ID", "other-org")
	t.Setenv("OPENAI_PROJECT_ID", "other-project")
	t.Setenv("LLM_MAX_RETRIES", "0")
	for _, tc := range []struct{ name, argument, want string }{
		{"empty_argument", "", "claude-haiku-4-5"},
		{"forward_environment", os.Getenv("LLM_MODEL"), "claude-sonnet-4-6"},
		{"explicit_haiku", "claude-haiku-4-5", "claude-haiku-4-5"},
		{"explicit_id", "gpt-5-5", "gpt-5-5"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			// These tests own the process-wide HTTP transport and run serially.
			previous := http.DefaultTransport
			t.Cleanup(func() { http.DefaultTransport = previous })
			calls := 0
			http.DefaultTransport = transport(func(r *http.Request) (*http.Response, error) {
				calls++
				defer r.Body.Close()
				if r.Method != "POST" || r.URL.String() != "https://gateway.invalid/v1/chat/completions" {
					t.Error("unexpected route")
				}
				if r.Header.Get("Authorization") != "Bearer fixture-only" || r.Header.Get("OpenAI-Organization") != "" || r.Header.Get("OpenAI-Project") != "" {
					t.Error("unexpected authentication headers")
				}
				var body struct {
					Model string `json:"model"`
				}
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
					return nil, err
				}
				if body.Model != tc.want {
					t.Errorf("model = %q, want %q", body.Model, tc.want)
				}
				t.Logf("constructor argument = %q, request model = %q", tc.argument, body.Model)
				return &http.Response{
					StatusCode: http.StatusOK,
					Header:     http.Header{"Content-Type": {"application/json"}},
					Body:       io.NopCloser(strings.NewReader(`{"choices":[{"message":{"role":"assistant","content":"pong"}}]}`)),
					Request:    r,
				}, nil
			})
			p, err := harness9.NewProviderFromEnv(tc.argument)
			if err != nil {
				t.Fatal(err)
			}
			message, _, err := p.Generate(t.Context(), []harness9.Message{{Role: harness9.RoleUser, Content: "ping"}}, nil)
			if err != nil {
				t.Fatal(err)
			}
			if calls != 1 || message == nil || message.Content != "pong" {
				t.Fatal("expected one intercepted request and a synthetic reply")
			}
		})
	}
}

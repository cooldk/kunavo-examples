// A contract test for a streaming adapter using a small subset of SSE.
// The fixture sends one JSON data line per event, with one choice at most.
package stream_test

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type totals struct {
	In  int `json:"prompt_tokens"`
	Out int `json:"completion_tokens"`
}

type summary struct {
	Reason   string
	Reported *totals // nil means unknown. An explicit (0,0) is a report.
}

type frame struct {
	Choices []struct {
		Delta  struct{ Content string }
		Reason string `json:"finish_reason"`
	}
	Usage *totals
}

func stream(ctx context.Context, endpoint string, emit func(string) error) (summary, error) {
	var result summary
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, nil)
	if err != nil {
		return result, err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return result, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return result, fmt.Errorf("upstream HTTP %d", res.StatusCode)
	}
	lines := bufio.NewScanner(res.Body)
	for lines.Scan() {
		data, ok := strings.CutPrefix(lines.Text(), "data: ")
		if !ok {
			continue
		}
		if data == "[DONE]" {
			return result, nil
		}
		var f frame
		if err := json.Unmarshal([]byte(data), &f); err != nil {
			return result, err
		}
		if f.Usage != nil {
			result.Reported = f.Usage
		}
		for _, c := range f.Choices {
			if c.Reason != "" {
				result.Reason = c.Reason
			}
			if c.Delta.Content != "" {
				if err := emit(c.Delta.Content); err != nil {
					return result, err
				}
			}
		}
	}
	if err := lines.Err(); err != nil {
		return result, err
	}
	return result, io.ErrUnexpectedEOF
}

// The gateway owns recording and any fallback estimate. Return partial
// information even on failure. A single attempt cannot guarantee persistence.
func serve(ctx context.Context, endpoint string, emit func(string) error, record func(context.Context, summary, error)) error {
	result, err := stream(ctx, endpoint, emit)
	// Only the short bookkeeping call may outlive the downstream request.
	writeCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
	defer cancel()
	record(writeCtx, result, err)
	return err
}

func TestStream(t *testing.T) {
	const text = `{"choices":[{"delta":{"content":"Hello"}}],"usage":null}`
	const stop = `{"choices":[{"delta":{},"finish_reason":"stop"}]}`
	const usage = `{"choices":[],"usage":{"prompt_tokens":7,"completion_tokens":3}}`
	const same = `{"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":7,"completion_tokens":3}}`
	const zero = `{"choices":[],"usage":{"prompt_tokens":0,"completion_tokens":0}}`
	const done = "[DONE]"
	cancelled := context.Canceled
	writeErr := errors.New("client write failed")
	expected := &totals{7, 3}
	for _, tc := range []struct {
		name    string
		tail    []string
		want    *totals
		reason  string
		failure error
	}{
		{"before", []string{usage, stop, done}, expected, "stop", nil},
		{"same", []string{same, done}, expected, "stop", nil},
		{"after", []string{stop, usage, done}, expected, "stop", nil},
		{"explicit zero", []string{stop, zero, done}, &totals{}, "stop", nil},
		{"missing", []string{stop, done}, nil, "stop", nil},
		{"truncated", []string{stop}, nil, "stop", io.ErrUnexpectedEOF},
		{"truncated after usage", []string{stop, usage}, expected, "stop", io.ErrUnexpectedEOF},
		{"cancel", nil, nil, "", cancelled},
		{"write error", nil, nil, "", writeErr},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(t.Context(), 3*time.Second)
			defer cancel()
			emitted := make(chan struct{})
			stopped := make(chan struct{})
			upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				defer close(stopped)
				w.Header().Set("Content-Type", "text/event-stream")
				fmt.Fprintf(w, "data: %s\n\n", text)
				w.(http.Flusher).Flush()
				// Wait for actual delivery before releasing the rest. No sleeps.
				select {
				case <-emitted:
				case <-r.Context().Done():
					return
				case <-time.After(4 * time.Second):
					t.Error("first delta was buffered")
					return
				}
				if tc.tail == nil {
					select {
					case <-r.Context().Done():
					case <-time.After(4 * time.Second):
						t.Error("upstream left open")
					}
					return
				}
				for _, event := range tc.tail {
					fmt.Fprintf(w, "data: %s\n\n", event)
				}
			}))
			defer upstream.Close()
			var output string
			var got summary
			records := 0
			err := serve(ctx, upstream.URL, func(delta string) error {
				output += delta
				close(emitted)
				if tc.failure == cancelled {
					cancel()
				}
				if tc.failure == writeErr {
					return writeErr
				}
				return nil
			}, func(writeCtx context.Context, s summary, cause error) {
				records++
				got = s
				_, bounded := writeCtx.Deadline()
				if writeCtx.Err() != nil || !bounded || writeCtx.Done() == ctx.Done() {
					t.Error("recording needs its own bounded lifetime")
				}
				if !errors.Is(cause, tc.failure) {
					t.Fatalf("recorded %v, want %v", cause, tc.failure)
				}
			})
			if records != 1 {
				t.Fatalf("record attempts %d, want 1", records)
			}
			if !errors.Is(err, tc.failure) || output != "Hello" || got.Reason != tc.reason {
				t.Fatalf("text %q, reason %q, err %v", output, got.Reason, err)
			}
			if (got.Reported == nil) != (tc.want == nil) || (tc.want != nil && *got.Reported != *tc.want) {
				t.Fatalf("usage %v, want %v", got.Reported, tc.want)
			}
			select {
			case <-stopped:
			case <-time.After(2 * time.Second):
				t.Error("upstream did not stop")
			}
		})
	}
}
